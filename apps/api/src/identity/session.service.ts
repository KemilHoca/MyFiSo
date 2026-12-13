import { Injectable } from '@nestjs/common';
import type { ClientKind, NativeTokens, UserRole } from '@myfiso/domain';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../database/prisma.service.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import {
  formatSessionToken,
  hashesEqual,
  parseSessionToken,
  randomSecret,
  sha256,
} from './crypto.util.js';
import {
  ACCESS_TOKEN_TTL_MS,
  LAST_SEEN_UPDATE_INTERVAL_MS,
  lifetimesFor,
  REAUTH_WINDOW_MS,
} from './session.policy.js';

export interface CreatedSession {
  sessionId: string;
  absoluteExpiresAt: Date;
  /** Web: cookie value. */
  cookieToken?: string;
  /** Native: access and refresh tokens. */
  tokens?: NativeTokens;
}

interface SessionUser {
  id: string;
  role: UserRole;
}

const sessionWithUser = {
  include: {
    user: {
      select: {
        role: true,
        emailVerifiedAt: true,
        totp: { select: { confirmedAt: true } },
        deletionRequest: { select: { scheduledFor: true } },
      },
    },
  },
} as const;

/** Opaque server-side sessions with refresh-token rotation and reuse detection (ADR-0007). */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    user: SessionUser,
    client: ClientKind,
    meta: RequestMeta & { deviceName?: string | undefined },
  ): Promise<CreatedSession> {
    const now = new Date();
    const { idleMs, absoluteMs } = lifetimesFor(user.role);
    const secret = randomSecret();
    const accessSecret = client === 'native' ? randomSecret() : null;
    const accessExpiresAt = accessSecret ? new Date(now.getTime() + ACCESS_TOKEN_TTL_MS) : null;
    const absoluteExpiresAt = new Date(now.getTime() + absoluteMs);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        client,
        secretHash: sha256(secret),
        accessSecretHash: accessSecret ? sha256(accessSecret) : null,
        accessExpiresAt,
        deviceName: meta.deviceName ?? null,
        userAgent: meta.userAgent?.slice(0, 256) ?? null,
        ipAddress: meta.ipAddress,
        lastSeenAt: now,
        // Creating a session always follows a fresh credential check.
        reauthenticatedAt: now,
        idleExpiresAt: new Date(now.getTime() + idleMs),
        absoluteExpiresAt,
      },
    });

    if (client === 'web') {
      return {
        sessionId: session.id,
        absoluteExpiresAt,
        cookieToken: formatSessionToken(session.id, secret),
      };
    }
    return {
      sessionId: session.id,
      absoluteExpiresAt,
      tokens: {
        accessToken: formatSessionToken(session.id, accessSecret ?? ''),
        accessTokenExpiresAt: (accessExpiresAt ?? now).toISOString(),
        refreshToken: formatSessionToken(session.id, secret),
      },
    };
  }

  /** Web: validates the session cookie and slides the idle expiry. */
  async authenticateCookie(token: string): Promise<AuthContext | null> {
    const parsed = parseSessionToken(token);
    if (!parsed) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: parsed.id },
      ...sessionWithUser,
    });
    if (!session || session.client !== 'web' || !this.isActive(session)) return null;
    if (!hashesEqual(session.secretHash, sha256(parsed.secret))) return null;
    await this.touch(session);
    return toContext(session);
  }

  /** Native: validates a short-lived access token. */
  async authenticateAccess(token: string): Promise<AuthContext | null> {
    const parsed = parseSessionToken(token);
    if (!parsed) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: parsed.id },
      ...sessionWithUser,
    });
    if (!session || session.client !== 'native' || !this.isActive(session)) return null;
    if (!session.accessSecretHash || !session.accessExpiresAt) return null;
    if (session.accessExpiresAt.getTime() <= Date.now()) return null;
    if (!hashesEqual(session.accessSecretHash, sha256(parsed.secret))) return null;
    await this.touch(session);
    return toContext(session);
  }

  /**
   * Native: rotates the refresh token. Presenting any refresh token other than the current
   * one means it was stolen or replayed, so the whole session is revoked.
   */
  async refresh(refreshToken: string, meta: RequestMeta): Promise<NativeTokens | null> {
    const parsed = parseSessionToken(refreshToken);
    if (!parsed) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: parsed.id },
      ...sessionWithUser,
    });
    if (!session || session.client !== 'native' || !this.isActive(session)) return null;

    const presentedHash = sha256(parsed.secret);
    if (!hashesEqual(session.secretHash, presentedHash)) {
      await this.revokeForReuse(session.id, session.userId, meta);
      return null;
    }

    const now = new Date();
    const secret = randomSecret();
    const accessSecret = randomSecret();
    const accessExpiresAt = new Date(now.getTime() + ACCESS_TOKEN_TTL_MS);
    const { idleMs } = lifetimesFor(session.user.role);
    // Conditional update: a concurrent refresh with the same token loses and counts as reuse.
    const rotated = await this.prisma.session.updateMany({
      where: { id: session.id, secretHash: presentedHash, revokedAt: null },
      data: {
        secretHash: sha256(secret),
        accessSecretHash: sha256(accessSecret),
        accessExpiresAt,
        lastSeenAt: now,
        idleExpiresAt: minDate(new Date(now.getTime() + idleMs), session.absoluteExpiresAt),
      },
    });
    if (rotated.count !== 1) {
      await this.revokeForReuse(session.id, session.userId, meta);
      return null;
    }
    return {
      accessToken: formatSessionToken(session.id, accessSecret),
      accessTokenExpiresAt: accessExpiresAt.toISOString(),
      refreshToken: formatSessionToken(session.id, secret),
    };
  }

  async markReauthenticated(sessionId: string): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { reauthenticatedAt: new Date() },
    });
  }

  /** True when the user proved a credential in this session within the re-auth window. */
  async isRecentlyAuthenticated(sessionId: string): Promise<boolean> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      select: { reauthenticatedAt: true },
    });
    const at = session?.reauthenticatedAt;
    return at != null && Date.now() - at.getTime() <= REAUTH_WINDOW_MS;
  }

  /** Shortens an existing session to the limits of a (new) role; never extends it. */
  async applyRoleLifetimes(sessionId: string, role: UserRole): Promise<void> {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) return;
    const { idleMs, absoluteMs } = lifetimesFor(role);
    const absoluteExpiresAt = minDate(
      session.absoluteExpiresAt,
      new Date(session.createdAt.getTime() + absoluteMs),
    );
    const idleExpiresAt = minDate(
      minDate(session.idleExpiresAt, new Date(Date.now() + idleMs)),
      absoluteExpiresAt,
    );
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { absoluteExpiresAt, idleExpiresAt },
    });
  }

  /** The user's sessions that can still be used, most recently active first. */
  async listActive(userId: string) {
    const now = new Date();
    return this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        idleExpiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
      },
      orderBy: { lastSeenAt: 'desc' },
      select: {
        id: true,
        client: true,
        deviceName: true,
        userAgent: true,
        createdAt: true,
        lastSeenAt: true,
      },
    });
  }

  /**
   * Revokes one of the user's own sessions. The user id is part of the filter, so another
   * user's session id has no effect (IDOR). Returns false when nothing was revoked.
   */
  async revokeOwned(userId: string, sessionId: string, reason: string): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return result.count === 1;
  }

  /** True when the user has signed in before from this client and device or browser. */
  async isKnownDevice(
    userId: string,
    client: ClientKind,
    meta: RequestMeta & { deviceName?: string | undefined },
  ): Promise<{ known: boolean; firstSession: boolean }> {
    const previous = await this.prisma.session.count({ where: { userId } });
    if (previous === 0) return { known: true, firstSession: true };
    const matching = await this.prisma.session.count({
      where: {
        userId,
        client,
        userAgent: meta.userAgent?.slice(0, 256) ?? null,
        ...(meta.deviceName ? { deviceName: meta.deviceName } : {}),
      },
    });
    return { known: matching > 0, firstSession: false };
  }

  async revoke(sessionId: string, reason: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  async revokeAllForUser(
    userId: string,
    reason: string,
    exceptSessionId?: string,
  ): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return result.count;
  }

  private isActive(session: {
    revokedAt: Date | null;
    idleExpiresAt: Date;
    absoluteExpiresAt: Date;
  }): boolean {
    const now = Date.now();
    return (
      session.revokedAt === null &&
      session.idleExpiresAt.getTime() > now &&
      session.absoluteExpiresAt.getTime() > now
    );
  }

  private async touch(session: {
    id: string;
    lastSeenAt: Date;
    absoluteExpiresAt: Date;
    user: { role: UserRole };
  }): Promise<void> {
    const now = Date.now();
    if (now - session.lastSeenAt.getTime() < LAST_SEEN_UPDATE_INTERVAL_MS) return;
    const { idleMs } = lifetimesFor(session.user.role);
    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        lastSeenAt: new Date(now),
        idleExpiresAt: minDate(new Date(now + idleMs), session.absoluteExpiresAt),
      },
    });
  }

  private async revokeForReuse(sessionId: string, userId: string, meta: RequestMeta) {
    await this.revoke(sessionId, 'refresh_token_reuse');
    await this.audit.securityEvent({
      userId,
      type: 'auth.refresh_token_reuse',
      severity: 'critical',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { sessionId },
    });
  }
}

function minDate(a: Date, b: Date): Date {
  return a.getTime() <= b.getTime() ? a : b;
}

function toContext(session: {
  id: string;
  userId: string;
  client: ClientKind;
  user: {
    role: UserRole;
    emailVerifiedAt: Date | null;
    totp: { confirmedAt: Date | null } | null;
    deletionRequest: { scheduledFor: Date } | null;
  };
}): AuthContext {
  return {
    userId: session.userId,
    sessionId: session.id,
    role: session.user.role,
    emailVerified: session.user.emailVerifiedAt !== null,
    mfaEnabled: session.user.totp?.confirmedAt != null,
    deletionPending: session.user.deletionRequest !== null,
    client: session.client,
  };
}

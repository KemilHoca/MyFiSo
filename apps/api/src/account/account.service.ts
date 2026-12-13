import { Injectable } from '@nestjs/common';
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  type AccountDeletionResponse,
  type ProfileResponse,
  type RevokedSessionsResponse,
  type SessionListResponse,
  type updateProfileRequestSchema,
} from '@myfiso/domain';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { ApiError } from '../common/api-error.js';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { AuthService, toLocale } from '../identity/auth.service.js';
import type { AuthContext, RequestMeta } from '../identity/auth.types.js';
import { EmailTokenService } from '../identity/email-token.service.js';
import { PasswordService } from '../identity/password.service.js';
import { EMAIL_LINK_COOLDOWN_MS, VERIFY_EMAIL_TTL_MS } from '../identity/session.policy.js';
import { SessionService } from '../identity/session.service.js';
import { MailService } from '../mail/mail.service.js';

type ProfileUpdate = z.output<typeof updateProfileRequestSchema>;

const DAY_MS = 24 * 3_600_000;

/**
 * The signed-in user's own account (PRD §5): profile, credentials, sessions, temporary
 * closing and permanent deletion. Every query is scoped to the caller's user id.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly passwords: PasswordService,
    private readonly emailTokens: EmailTokenService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  async profile(userId: string): Promise<ProfileResponse> {
    return toProfile(await this.user(userId));
  }

  async updateProfile(auth: AuthContext, input: ProfileUpdate): Promise<ProfileResponse> {
    const data: Prisma.UserUpdateInput = {};
    if (input.username !== undefined) data.username = input.username;
    if (input.displayName !== undefined) data.displayName = input.displayName;
    if (input.bio !== undefined) data.bio = input.bio;
    if (input.socialLinks !== undefined) data.socialLinks = input.socialLinks;
    if (input.locale !== undefined) data.locale = input.locale;

    let user;
    try {
      user = await this.prisma.user.update({ where: { id: auth.userId }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(400, 'VALIDATION_FAILED', { fields: { username: 'USERNAME_TAKEN' } });
      }
      throw error;
    }
    // Field names only: profile text is the user's content and stays out of the audit log.
    await this.audit.record({
      actorUserId: auth.userId,
      action: 'account.profile_updated',
      targetType: 'user',
      targetId: auth.userId,
      metadata: { fields: Object.keys(data).join(',') },
    });
    return toProfile(user);
  }

  /**
   * Sends a confirmation link to the new address and a notice to the current one. When the
   * new address already belongs to another account nothing is sent and the response is the
   * same, so the endpoint cannot be used to discover accounts.
   */
  async requestEmailChange(auth: AuthContext, newEmail: string, meta: RequestMeta) {
    await this.auth.requireRecentAuth(auth);
    const user = await this.user(auth.userId);
    if (newEmail === user.email) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fields: { newEmail: 'EMAIL_UNCHANGED' } });
    }
    const last = await this.emailTokens.lastIssuedAt(user.id, 'change_email');
    if (last && Date.now() - last.getTime() < EMAIL_LINK_COOLDOWN_MS) {
      throw new ApiError(429, 'RATE_LIMITED', {
        retryAfterSeconds: Math.ceil((last.getTime() + EMAIL_LINK_COOLDOWN_MS - Date.now()) / 1000),
      });
    }

    const taken = await this.prisma.user.count({ where: { email: newEmail } });
    await this.audit.securityEvent({
      userId: user.id,
      type: taken > 0 ? 'account.email_change_conflict' : 'account.email_change_requested',
      severity: 'info',
      ...meta,
    });
    if (taken > 0) return;

    const token = await this.emailTokens.issue(
      user.id,
      'change_email',
      VERIFY_EMAIL_TTL_MS,
      newEmail,
    );
    await this.mail.enqueue({
      to: newEmail,
      locale: toLocale(user.locale),
      template: 'email-change',
      params: {
        link: this.auth.appLink('/confirm-email', token),
        expiresInHours: VERIFY_EMAIL_TTL_MS / 3_600_000,
      },
    });
    await this.auth.sendSecurityNotice(user, 'email_change_requested', { detail: newEmail });
  }

  /** Opened from the link sent to the new address; works without a session. */
  async confirmEmailChange(token: string, meta: RequestMeta): Promise<void> {
    const claimed = await this.emailTokens.consumeEmailChange(token);
    if (!claimed) throw new ApiError(400, 'TOKEN_INVALID');
    const before = await this.prisma.user.findUnique({ where: { id: claimed.userId } });
    if (!before) throw new ApiError(400, 'TOKEN_INVALID');

    try {
      await this.prisma.user.update({
        where: { id: claimed.userId },
        data: { email: claimed.newEmail, emailVerifiedAt: new Date() },
      });
    } catch (error) {
      // The address was registered by someone else after the link was sent.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(400, 'TOKEN_INVALID');
      }
      throw error;
    }
    // Reset links went to the old address, which no longer controls the account.
    await this.emailTokens.revokeUnused(claimed.userId, 'reset_password');
    await this.audit.record({
      actorUserId: claimed.userId,
      action: 'account.email_changed',
      targetType: 'user',
      targetId: claimed.userId,
    });
    await this.audit.securityEvent({
      userId: claimed.userId,
      type: 'account.email_changed',
      severity: 'warning',
      ...meta,
    });
    await this.auth.sendSecurityNotice(before, 'email_changed');
  }

  /** Keeps the current session and signs out every other one. */
  async changePassword(auth: AuthContext, newPassword: string, meta: RequestMeta): Promise<void> {
    await this.auth.requireRecentAuth(auth);
    this.auth.assertNotCommon(newPassword);
    const passwordHash = await this.passwords.hash(newPassword);
    const user = await this.prisma.user.update({
      where: { id: auth.userId },
      data: { passwordHash, passwordChangedAt: new Date() },
    });
    const revoked = await this.sessions.revokeAllForUser(
      auth.userId,
      'password_changed',
      auth.sessionId,
    );
    await this.emailTokens.revokeUnused(auth.userId, 'reset_password');
    await this.audit.record({
      actorUserId: auth.userId,
      action: 'account.password_changed',
      targetType: 'user',
      targetId: auth.userId,
    });
    await this.audit.securityEvent({
      userId: auth.userId,
      type: 'account.password_changed',
      severity: 'warning',
      ...meta,
      metadata: { revokedSessions: revoked },
    });
    await this.auth.sendSecurityNotice(user, 'password_changed');
  }

  async listSessions(auth: AuthContext): Promise<SessionListResponse> {
    const sessions = await this.sessions.listActive(auth.userId);
    return {
      sessions: sessions.map((session) => ({
        id: session.id,
        client: session.client,
        deviceName: session.deviceName,
        userAgent: session.userAgent,
        createdAt: session.createdAt.toISOString(),
        lastSeenAt: session.lastSeenAt.toISOString(),
        current: session.id === auth.sessionId,
      })),
    };
  }

  /** Another user's session id answers `NOT_FOUND`, exactly like an unknown id. */
  async revokeSession(auth: AuthContext, sessionId: string, meta: RequestMeta): Promise<void> {
    if (!(await this.sessions.revokeOwned(auth.userId, sessionId, 'revoked_by_user'))) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    await this.audit.securityEvent({
      userId: auth.userId,
      type: 'session.revoked',
      severity: 'info',
      ...meta,
      metadata: { sessionId, current: sessionId === auth.sessionId },
    });
  }

  async revokeOtherSessions(
    auth: AuthContext,
    meta: RequestMeta,
  ): Promise<RevokedSessionsResponse> {
    const revoked = await this.sessions.revokeAllForUser(
      auth.userId,
      'revoked_by_user',
      auth.sessionId,
    );
    await this.audit.securityEvent({
      userId: auth.userId,
      type: 'session.revoked_others',
      severity: 'info',
      ...meta,
      metadata: { revoked },
    });
    return { revoked };
  }

  /** Temporary closing: every session ends; signing in again reopens the account. */
  async deactivate(auth: AuthContext, meta: RequestMeta): Promise<void> {
    this.assertNotOwner(auth);
    await this.auth.requireRecentAuth(auth);
    const user = await this.prisma.user.update({
      where: { id: auth.userId },
      data: { deactivatedAt: new Date() },
    });
    const revoked = await this.sessions.revokeAllForUser(auth.userId, 'account_deactivated');
    await this.record(auth, 'account.deactivated', meta, { revokedSessions: revoked });
    await this.auth.sendSecurityNotice(user, 'account_deactivated');
  }

  /**
   * Schedules permanent deletion in 14 days and signs out other sessions. The current
   * session stays so the user sees the date and can cancel; everything else is refused
   * with `ACCOUNT_DELETION_PENDING` until then.
   */
  async requestDeletion(auth: AuthContext, meta: RequestMeta): Promise<AccountDeletionResponse> {
    this.assertNotOwner(auth);
    await this.auth.requireRecentAuth(auth);
    const scheduledFor = new Date(Date.now() + ACCOUNT_DELETION_GRACE_DAYS * DAY_MS);
    const request = await this.prisma.accountDeletionRequest.upsert({
      where: { userId: auth.userId },
      create: { userId: auth.userId, scheduledFor },
      update: {},
    });
    const revoked = await this.sessions.revokeAllForUser(
      auth.userId,
      'deletion_requested',
      auth.sessionId,
    );
    await this.record(auth, 'account.deletion_requested', meta, {
      scheduledFor: request.scheduledFor.toISOString(),
      revokedSessions: revoked,
    });
    await this.auth.sendSecurityNotice(await this.user(auth.userId), 'deletion_requested', {
      at: request.scheduledFor,
    });
    return { scheduledFor: request.scheduledFor.toISOString() };
  }

  async cancelDeletion(auth: AuthContext, meta: RequestMeta): Promise<void> {
    const removed = await this.prisma.accountDeletionRequest.deleteMany({
      where: { userId: auth.userId },
    });
    if (removed.count === 0) return;
    await this.record(auth, 'account.deletion_cancelled', meta);
    await this.auth.sendSecurityNotice(await this.user(auth.userId), 'deletion_cancelled');
  }

  /** The installation's Owner must stay reachable; recovery goes through ADR-0014. */
  private assertNotOwner(auth: AuthContext): void {
    if (auth.role === 'owner') throw new ApiError(403, 'OWNER_ACCOUNT_PROTECTED');
  }

  private async user(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED');
    return user;
  }

  private async record(
    auth: AuthContext,
    action: string,
    meta: RequestMeta,
    metadata?: Record<string, string | number>,
  ): Promise<void> {
    await this.audit.record({
      actorUserId: auth.userId,
      action,
      targetType: 'user',
      targetId: auth.userId,
      ...(metadata ? { metadata } : {}),
    });
    await this.audit.securityEvent({
      userId: auth.userId,
      type: action,
      severity: 'warning',
      ...meta,
      metadata: { sessionId: auth.sessionId, ...metadata },
    });
  }
}

function toProfile(user: {
  username: string | null;
  displayName: string | null;
  bio: string | null;
  socialLinks: string[];
  locale: string;
}): ProfileResponse {
  return {
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    socialLinks: user.socialLinks,
    locale: toLocale(user.locale),
  };
}

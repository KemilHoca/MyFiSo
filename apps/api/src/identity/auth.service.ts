import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthenticatedLoginResponse,
  describeDevice,
  type LegalDocumentId,
  type loginMfaRequestSchema,
  type LoginResponse,
  LEGAL_DOCUMENT_IDS,
  LEGAL_DOCUMENTS,
  type Locale,
  type MeResponse,
  type NativeTokens,
  type reauthenticateRequestSchema,
  type UserRole,
} from '@myfiso/domain';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { ApiError } from '../common/api-error.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import type { SecurityNoticeKind } from '../mail/mail.types.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { EmailTokenService } from './email-token.service.js';
import { LoginChallengeService } from './login-challenge.service.js';
import { MfaService } from './mfa.service.js';
import { PasswordService } from './password.service.js';
import {
  EMAIL_LINK_COOLDOWN_MS,
  lockoutDurationMs,
  RESET_PASSWORD_TTL_MS,
  VERIFY_EMAIL_TTL_MS,
} from './session.policy.js';
import { type CreatedSession, SessionService } from './session.service.js';

interface RegisterInput {
  email: string;
  password: string;
  locale: Locale;
}

interface LoginInput {
  email: string;
  password: string;
  client: 'web' | 'native';
  deviceName?: string | undefined;
}

type LoginMfaInput = z.output<typeof loginMfaRequestSchema>;
type ReauthenticateInput = z.output<typeof reauthenticateRequestSchema>;
type LoginMethod = 'password' | LoginMfaInput['method'];

export interface LoginResult {
  response: LoginResponse;
  /** Absent while the second factor is pending. */
  session?: CreatedSession;
}

interface UserRecord {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
  role: UserRole;
  locale: string;
  username: string | null;
  deactivatedAt: Date | null;
  createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly emailTokens: EmailTokenService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly mfa: MfaService,
    private readonly challenges: LoginChallengeService,
  ) {}

  /**
   * Always resolves the same way whether or not the address is registered, so the endpoint
   * cannot be used to discover accounts. The existing owner gets an informational e-mail.
   */
  async register(input: RegisterInput): Promise<void> {
    this.assertNotCommon(input.password);
    // Hash first on every path so response time does not reveal whether the account exists.
    const passwordHash = await this.passwords.hash(input.password);

    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      await this.sendAccountExists(existing);
      return;
    }

    let user: UserRecord;
    try {
      user = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          locale: input.locale,
          consents: {
            create: LEGAL_DOCUMENT_IDS.map((document) => ({
              document,
              version: LEGAL_DOCUMENTS[document].version,
            })),
          },
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await this.prisma.user.findUnique({ where: { email: input.email } });
        if (raced) await this.sendAccountExists(raced);
        return;
      }
      throw error;
    }

    await this.audit.record({
      actorUserId: user.id,
      action: 'auth.register',
      targetType: 'user',
      targetId: user.id,
    });
    await this.sendVerification(user);
  }

  async verifyEmail(token: string): Promise<void> {
    const userId = await this.emailTokens.consume(token, 'verify_email');
    if (!userId) throw new ApiError(400, 'TOKEN_INVALID');
    await this.prisma.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'auth.email_verified',
      targetType: 'user',
      targetId: userId,
    });
  }

  async resendVerification(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt) return;
    if (await this.inCooldown(user.id, 'verify_email')) return;
    await this.sendVerification(user);
  }

  /**
   * Password step. Without 2FA it creates the session; with 2FA it returns a short-lived
   * challenge and no session exists until `loginMfa` succeeds.
   */
  async login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      await this.passwords.verifyDummy(input.password);
      throw new ApiError(401, 'INVALID_CREDENTIALS');
    }

    await this.assertNotLocked(user, meta);
    if (!(await this.passwords.verify(user.passwordHash, input.password))) {
      await this.registerFailure(user.id, meta, 'auth.login_failed');
      throw new ApiError(401, 'INVALID_CREDENTIALS');
    }

    if (await this.mfa.isEnabled(user.id)) {
      const challenge = await this.challenges.issue(user.id, input.client, input.deviceName);
      await this.audit.securityEvent({
        userId: user.id,
        type: 'auth.login_mfa_challenged',
        severity: 'info',
        ...meta,
        metadata: { client: input.client },
      });
      return {
        response: {
          status: 'mfa_required',
          challengeToken: challenge.token,
          challengeExpiresAt: challenge.expiresAt.toISOString(),
        },
      };
    }

    await this.clearFailures(user);
    const login = { client: input.client, deviceName: input.deviceName };
    const newDevice = await this.prepareLogin(user, login, meta);
    const result = await this.startSession(user, input.client, input.deviceName, meta);
    await this.recordLoginSucceeded(
      user,
      { ...login, sessionId: result.session.sessionId, newDevice },
      meta,
      'password',
    );
    return result;
  }

  /** Second login step: a code from the authenticator app or a single-use recovery code. */
  async loginMfa(input: LoginMfaInput, meta: RequestMeta): Promise<LoginResult> {
    const challenge = await this.challenges.find(input.challengeToken);
    if (!challenge) throw new ApiError(401, 'TOKEN_INVALID');
    const user = await this.prisma.user.findUnique({ where: { id: challenge.userId } });
    if (!user) throw new ApiError(401, 'TOKEN_INVALID');
    await this.assertNotLocked(user, meta);

    const valid =
      input.method === 'totp'
        ? await this.mfa.verifyTotp(user.id, input.code)
        : await this.mfa.consumeRecoveryCode(user.id, input.code);
    if (!valid) {
      await this.challenges.recordFailure(challenge.id);
      await this.registerFailure(user.id, meta, 'auth.mfa_failed');
      throw new ApiError(401, 'MFA_CODE_INVALID');
    }
    if (!(await this.challenges.consume(challenge.id))) throw new ApiError(401, 'TOKEN_INVALID');

    await this.clearFailures(user);
    if (input.method === 'recovery_code') {
      await this.audit.securityEvent({
        userId: user.id,
        type: 'auth.recovery_code_used',
        severity: 'warning',
        ...meta,
        metadata: { remaining: await this.mfa.remainingRecoveryCodes(user.id) },
      });
      await this.sendSecurityNotice(user, 'recovery_code_used');
    }
    const login = { client: challenge.client, deviceName: challenge.deviceName ?? undefined };
    const newDevice = await this.prepareLogin(user, login, meta);
    const result = await this.startSession(user, login.client, login.deviceName, meta);
    await this.recordLoginSucceeded(
      user,
      { ...login, sessionId: result.session.sessionId, newDevice },
      meta,
      input.method,
    );
    return result;
  }

  /**
   * Confirms the caller again (password, or a TOTP code when 2FA is on) so that critical
   * actions within the next 10 minutes are allowed. Failures count towards the lockout.
   */
  async reauthenticate(auth: AuthContext, input: ReauthenticateInput, meta: RequestMeta) {
    const user = await this.prisma.user.findUnique({ where: { id: auth.userId } });
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED');
    await this.assertNotLocked(user, meta);

    const valid =
      input.method === 'password'
        ? await this.passwords.verify(user.passwordHash, input.password)
        : await this.mfa.verifyTotp(user.id, input.code);
    if (!valid) {
      await this.registerFailure(user.id, meta, 'auth.reauth_failed');
      throw new ApiError(
        401,
        input.method === 'password' ? 'INVALID_CREDENTIALS' : 'MFA_CODE_INVALID',
      );
    }
    await this.clearFailures(user);
    await this.sessions.markReauthenticated(auth.sessionId);
    await this.audit.securityEvent({
      userId: user.id,
      type: 'auth.reauthenticated',
      severity: 'info',
      ...meta,
      metadata: { method: input.method, sessionId: auth.sessionId },
    });
  }

  /** Throws `REAUTH_REQUIRED` unless the session proved a credential in the last 10 minutes. */
  async requireRecentAuth(auth: AuthContext): Promise<void> {
    if (!(await this.sessions.isRecentlyAuthenticated(auth.sessionId))) {
      throw new ApiError(403, 'REAUTH_REQUIRED');
    }
  }

  async sendSecurityNotice(
    user: { email: string; locale: string },
    kind: SecurityNoticeKind,
    extra: { at?: Date; detail?: string } = {},
  ): Promise<void> {
    await this.mail.enqueue({
      to: user.email,
      locale: toLocale(user.locale),
      template: 'security-notice',
      params: {
        kind,
        link: this.appLink(NOTICE_PATHS[kind] ?? '/security'),
        ...(extra.at ? { at: extra.at.toISOString() } : {}),
        ...(extra.detail ? { detail: extra.detail } : {}),
      },
    });
  }

  /** Absolute link into the app, optionally carrying a one-time token. */
  appLink(path: string, token?: string): string {
    const url = new URL(path, this.env.APP_ORIGIN);
    if (token) url.searchParams.set('token', token);
    return url.toString();
  }

  /**
   * Runs after the credentials were accepted and before the session exists: reopens a
   * temporarily closed account and tells whether this device was seen before.
   */
  private async prepareLogin(
    user: UserRecord,
    login: { client: 'web' | 'native'; deviceName: string | undefined },
    meta: RequestMeta,
  ): Promise<boolean> {
    if (user.deactivatedAt) {
      await this.prisma.user.update({ where: { id: user.id }, data: { deactivatedAt: null } });
      await this.audit.record({
        actorUserId: user.id,
        action: 'account.reactivated',
        targetType: 'user',
        targetId: user.id,
      });
      await this.sendSecurityNotice(user, 'account_reactivated');
    }
    const device = await this.sessions.isKnownDevice(user.id, login.client, {
      ...meta,
      deviceName: login.deviceName,
    });
    return !device.known;
  }

  /**
   * Creates the session and the login response. The login method is deliberately not a
   * parameter: it is recorded by `recordLoginSucceeded`, so that no credential-type label
   * is passed into the call whose result carries the session token.
   */
  private async startSession(
    user: UserRecord,
    client: 'web' | 'native',
    deviceName: string | undefined,
    meta: RequestMeta,
  ): Promise<LoginResult & { session: CreatedSession }> {
    const session = await this.sessions.create(user, client, { ...meta, deviceName });
    const response: AuthenticatedLoginResponse = {
      status: 'authenticated',
      user: await this.toMe(user),
    };
    if (session.tokens) response.tokens = session.tokens;
    return { response, session };
  }

  private async recordLoginSucceeded(
    user: UserRecord,
    login: {
      client: 'web' | 'native';
      deviceName: string | undefined;
      sessionId: string;
      newDevice: boolean;
    },
    meta: RequestMeta,
    method: LoginMethod,
  ): Promise<void> {
    await this.audit.securityEvent({
      userId: user.id,
      type: 'auth.login_succeeded',
      severity: 'info',
      ...meta,
      metadata: {
        client: login.client,
        method,
        sessionId: login.sessionId,
        newDevice: login.newDevice,
      },
    });
    if (login.newDevice) {
      await this.sendSecurityNotice(user, 'new_sign_in', {
        at: new Date(),
        detail: describeDevice(login.deviceName ?? null, meta.userAgent),
      });
    }
  }

  private async assertNotLocked(
    user: { id: string; lockedUntil: Date | null },
    meta: RequestMeta,
  ): Promise<void> {
    const now = Date.now();
    if (!user.lockedUntil || user.lockedUntil.getTime() <= now) return;
    await this.audit.securityEvent({
      userId: user.id,
      type: 'auth.login_blocked_locked',
      severity: 'warning',
      ...meta,
    });
    throw new ApiError(429, 'ACCOUNT_LOCKED', {
      retryAfterSeconds: Math.ceil((user.lockedUntil.getTime() - now) / 1000),
    });
  }

  /** Wrong password or 2FA code: counts towards the account lockout (threat model T1). */
  private async registerFailure(userId: string, meta: RequestMeta, type: string): Promise<void> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    const lockMs = lockoutDurationMs(updated.failedLoginCount);
    if (lockMs > 0) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { lockedUntil: new Date(Date.now() + lockMs) },
      });
    }
    await this.audit.securityEvent({
      userId,
      type: lockMs > 0 ? 'auth.account_locked' : type,
      severity: 'warning',
      ...meta,
      metadata: { failedCount: updated.failedLoginCount },
    });
  }

  private async clearFailures(user: {
    id: string;
    failedLoginCount: number;
    lockedUntil: Date | null;
  }): Promise<void> {
    if (user.failedLoginCount === 0 && !user.lockedUntil) return;
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
  }

  async refresh(refreshToken: string, meta: RequestMeta): Promise<NativeTokens> {
    const tokens = await this.sessions.refresh(refreshToken, meta);
    if (!tokens) throw new ApiError(401, 'TOKEN_INVALID');
    return tokens;
  }

  async logout(auth: AuthContext): Promise<void> {
    await this.sessions.revoke(auth.sessionId, 'logout');
    await this.audit.record({
      actorUserId: auth.userId,
      action: 'auth.logout',
      targetType: 'session',
      targetId: auth.sessionId,
    });
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    if (await this.inCooldown(user.id, 'reset_password')) return;
    const token = await this.emailTokens.issue(user.id, 'reset_password', RESET_PASSWORD_TTL_MS);
    await this.mail.enqueue({
      to: user.email,
      locale: toLocale(user.locale),
      template: 'password-reset',
      params: {
        link: this.appLink('/reset-password', token),
        expiresInMinutes: RESET_PASSWORD_TTL_MS / 60_000,
      },
    });
  }

  async resetPassword(token: string, newPassword: string, meta: RequestMeta): Promise<void> {
    this.assertNotCommon(newPassword);
    const passwordHash = await this.passwords.hash(newPassword);
    const userId = await this.emailTokens.consume(token, 'reset_password');
    if (!userId) throw new ApiError(400, 'TOKEN_INVALID');

    const now = new Date();
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, passwordChangedAt: now, failedLoginCount: 0, lockedUntil: null },
    });
    // Receiving the link proves control of the address.
    if (!user.emailVerifiedAt) {
      await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: now } });
    }
    const revoked = await this.sessions.revokeAllForUser(userId, 'password_reset');

    await this.audit.record({
      actorUserId: userId,
      action: 'auth.password_reset',
      targetType: 'user',
      targetId: userId,
    });
    await this.audit.securityEvent({
      userId,
      type: 'auth.password_reset',
      severity: 'warning',
      ...meta,
      metadata: { revokedSessions: revoked },
    });
    await this.mail.enqueue({
      to: user.email,
      locale: toLocale(user.locale),
      template: 'password-changed',
      params: { resetLink: this.appLink('/forgot-password') },
    });
  }

  async me(userId: string): Promise<MeResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED');
    return this.toMe(user);
  }

  /** `accepted` is validated to equal the current versions by the request schema. */
  async acceptConsent(userId: string, accepted: Record<LegalDocumentId, string>): Promise<void> {
    await this.prisma.consentRecord.createMany({
      data: LEGAL_DOCUMENT_IDS.map((document) => ({
        userId,
        document,
        version: accepted[document],
      })),
      skipDuplicates: true,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'legal.consent_accepted',
      targetType: 'user',
      targetId: userId,
    });
  }

  private async toMe(user: UserRecord): Promise<MeResponse> {
    const accepted = await this.prisma.consentRecord.count({
      where: {
        userId: user.id,
        OR: LEGAL_DOCUMENT_IDS.map((document) => ({
          document,
          version: LEGAL_DOCUMENTS[document].version,
        })),
      },
    });
    const mfaEnabled = await this.mfa.isEnabled(user.id);
    const deletion = await this.prisma.accountDeletionRequest.findUnique({
      where: { userId: user.id },
      select: { scheduledFor: true },
    });
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      role: user.role,
      locale: toLocale(user.locale),
      consentRequired: accepted < LEGAL_DOCUMENT_IDS.length,
      mfaEnabled,
      mfaSetupRequired: user.role !== 'user' && !mfaEnabled,
      recoveryCodesRemaining: mfaEnabled ? await this.mfa.remainingRecoveryCodes(user.id) : 0,
      username: user.username,
      deletionScheduledFor: deletion?.scheduledFor.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async inCooldown(userId: string, purpose: 'verify_email' | 'reset_password') {
    const last = await this.emailTokens.lastIssuedAt(userId, purpose);
    return last !== null && Date.now() - last.getTime() < EMAIL_LINK_COOLDOWN_MS;
  }

  private async sendVerification(user: UserRecord): Promise<void> {
    const token = await this.emailTokens.issue(user.id, 'verify_email', VERIFY_EMAIL_TTL_MS);
    await this.mail.enqueue({
      to: user.email,
      locale: toLocale(user.locale),
      template: 'email-verification',
      params: {
        link: this.appLink('/verify-email', token),
        expiresInHours: VERIFY_EMAIL_TTL_MS / 3_600_000,
      },
    });
  }

  private async sendAccountExists(user: UserRecord): Promise<void> {
    await this.mail.enqueue({
      to: user.email,
      locale: toLocale(user.locale),
      template: 'account-exists',
      params: { loginLink: this.appLink('/login'), resetLink: this.appLink('/forgot-password') },
    });
  }

  /** Rejects passwords from the common-password list (threat model T2). */
  assertNotCommon(password: string): void {
    if (this.passwords.isCommon(password)) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fields: { password: 'PASSWORD_TOO_COMMON' } });
    }
  }
}

/** Where the button of each security e-mail leads; everything else opens `/security`. */
const NOTICE_PATHS: Partial<Record<SecurityNoticeKind, string>> = {
  mfa_reset_by_operator: '/login',
  new_sign_in: '/sessions',
  account_reactivated: '/sessions',
  password_changed: '/forgot-password',
  email_changed: '/login',
  account_deactivated: '/login',
  deletion_requested: '/login',
  deletion_cancelled: '/',
  account_deleted: '/',
};

export function toLocale(value: string): Locale {
  return value === 'en' ? 'en' : 'tr';
}

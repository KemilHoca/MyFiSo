import { Inject, Injectable } from '@nestjs/common';
import {
  type LegalDocumentId,
  type LoginResponse,
  LEGAL_DOCUMENT_IDS,
  LEGAL_DOCUMENTS,
  type Locale,
  type MeResponse,
  type NativeTokens,
  type UserRole,
} from '@myfiso/domain';
import { AuditService } from '../audit/audit.service.js';
import { ApiError } from '../common/api-error.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { EmailTokenService } from './email-token.service.js';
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

export interface LoginResult {
  response: LoginResponse;
  session: CreatedSession;
}

interface UserRecord {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
  role: UserRole;
  locale: string;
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

  async login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      await this.passwords.verifyDummy(input.password);
      throw new ApiError(401, 'INVALID_CREDENTIALS');
    }

    const now = Date.now();
    if (user.lockedUntil && user.lockedUntil.getTime() > now) {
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

    if (!(await this.passwords.verify(user.passwordHash, input.password))) {
      const updated = await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: { increment: 1 } },
        select: { failedLoginCount: true },
      });
      const lockMs = lockoutDurationMs(updated.failedLoginCount);
      if (lockMs > 0) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { lockedUntil: new Date(now + lockMs) },
        });
      }
      await this.audit.securityEvent({
        userId: user.id,
        type: lockMs > 0 ? 'auth.account_locked' : 'auth.login_failed',
        severity: 'warning',
        ...meta,
        metadata: { failedCount: updated.failedLoginCount },
      });
      throw new ApiError(401, 'INVALID_CREDENTIALS');
    }

    if (user.failedLoginCount > 0 || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: null },
      });
    }

    const session = await this.sessions.create(user, input.client, {
      ...meta,
      deviceName: input.deviceName,
    });
    await this.audit.securityEvent({
      userId: user.id,
      type: 'auth.login_succeeded',
      severity: 'info',
      ...meta,
      metadata: { client: input.client, sessionId: session.sessionId },
    });

    const response: LoginResponse = { user: await this.toMe(user) };
    if (session.tokens) response.tokens = session.tokens;
    return { response, session };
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
        link: this.link('/reset-password', token),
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
      params: { resetLink: this.link('/forgot-password') },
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
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      role: user.role,
      locale: toLocale(user.locale),
      consentRequired: accepted < LEGAL_DOCUMENT_IDS.length,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private assertNotCommon(password: string): void {
    if (this.passwords.isCommon(password)) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fields: { password: 'PASSWORD_TOO_COMMON' } });
    }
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
        link: this.link('/verify-email', token),
        expiresInHours: VERIFY_EMAIL_TTL_MS / 3_600_000,
      },
    });
  }

  private async sendAccountExists(user: UserRecord): Promise<void> {
    await this.mail.enqueue({
      to: user.email,
      locale: toLocale(user.locale),
      template: 'account-exists',
      params: { loginLink: this.link('/login'), resetLink: this.link('/forgot-password') },
    });
  }

  private link(path: string, token?: string): string {
    const url = new URL(path, this.env.APP_ORIGIN);
    if (token) url.searchParams.set('token', token);
    return url.toString();
  }
}

function toLocale(value: string): Locale {
  return value === 'en' ? 'en' : 'tr';
}

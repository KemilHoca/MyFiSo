import { Injectable } from '@nestjs/common';
import type { MfaSetupResponse, RecoveryCodesResponse } from '@myfiso/domain';
import { AuditService } from '../audit/audit.service.js';
import { ApiError } from '../common/api-error.js';
import { PrismaService } from '../database/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { MfaService } from './mfa.service.js';

/** User-facing 2FA flows: enrolment, recovery codes and turning 2FA off. */
@Injectable()
export class TwoFactorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mfa: MfaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Requires a recent credential check: otherwise someone with a stolen session could enrol
   * their own authenticator and lock the real user out.
   */
  async setup(auth: AuthContext): Promise<MfaSetupResponse> {
    await this.auth.requireRecentAuth(auth);
    const user = await this.user(auth.userId);
    return this.mfa.beginSetup(user);
  }

  async confirm(
    auth: AuthContext,
    code: string,
    meta: RequestMeta,
  ): Promise<RecoveryCodesResponse> {
    const recoveryCodes = await this.mfa.confirmSetup(auth.userId, code);
    const user = await this.user(auth.userId);
    await this.record(auth, 'mfa.enabled', meta);
    await this.auth.sendSecurityNotice(user, 'mfa_enabled');
    return { recoveryCodes };
  }

  async regenerateRecoveryCodes(
    auth: AuthContext,
    meta: RequestMeta,
  ): Promise<RecoveryCodesResponse> {
    await this.auth.requireRecentAuth(auth);
    const recoveryCodes = await this.mfa.regenerateRecoveryCodes(auth.userId);
    const user = await this.user(auth.userId);
    await this.record(auth, 'mfa.recovery_codes_regenerated', meta);
    await this.auth.sendSecurityNotice(user, 'recovery_codes_regenerated');
    return { recoveryCodes };
  }

  async disable(auth: AuthContext, meta: RequestMeta): Promise<void> {
    if (auth.role !== 'user') throw new ApiError(403, 'MFA_REQUIRED_FOR_ROLE');
    await this.auth.requireRecentAuth(auth);
    if (!(await this.mfa.isEnabled(auth.userId))) throw new ApiError(409, 'MFA_NOT_ENABLED');
    await this.mfa.remove(auth.userId);
    const user = await this.user(auth.userId);
    await this.record(auth, 'mfa.disabled', meta);
    await this.auth.sendSecurityNotice(user, 'mfa_disabled');
  }

  private async user(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED');
    return user;
  }

  private async record(auth: AuthContext, action: string, meta: RequestMeta): Promise<void> {
    await this.audit.record({
      actorUserId: auth.userId,
      action,
      targetType: 'user',
      targetId: auth.userId,
    });
    await this.audit.securityEvent({
      userId: auth.userId,
      type: action,
      severity: action === 'mfa.enabled' ? 'info' : 'warning',
      ...meta,
      metadata: { sessionId: auth.sessionId },
    });
  }
}

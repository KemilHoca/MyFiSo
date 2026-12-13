import { Injectable } from '@nestjs/common';
import { emailSchema } from '@myfiso/domain';
import { AuditService } from '../audit/audit.service.js';
import { ApiError } from '../common/api-error.js';
import { PrismaService } from '../database/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { sha256 } from './crypto.util.js';
import { MfaService } from './mfa.service.js';
import { generateCode, normalizeCode } from './one-time-code.js';
import { OWNER_BOOTSTRAP_CODE_TTL_MS } from './session.policy.js';
import { SessionService } from './session.service.js';

/** Serializes Owner promotion so two claims cannot both succeed. */
const OWNER_LOCK_KEY = 2_026_121_301;

export class OwnerCommandError extends Error {}

/**
 * Owner bootstrap and recovery (PRD §6, ADR-0014). The Owner is never hard-coded: the
 * server operator prints a one-time code with the CLI and the Owner enters it in the app.
 */
@Injectable()
export class OwnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly mfa: MfaService,
    private readonly audit: AuditService,
  ) {}

  /** CLI: issues a code for `email`. Earlier unused codes stop working. */
  async issueBootstrapCode(rawEmail: string): Promise<{ code: string; expiresAt: Date }> {
    const parsed = emailSchema.safeParse(rawEmail);
    if (!parsed.success) throw new OwnerCommandError('Not a valid e-mail address.');
    if (await this.ownerExists()) throw new OwnerCommandError('An Owner already exists.');

    const code = generateCode(12, 4);
    const expiresAt = new Date(Date.now() + OWNER_BOOTSTRAP_CODE_TTL_MS);
    await this.prisma.$transaction([
      this.prisma.ownerBootstrapCode.updateMany({
        where: { usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.ownerBootstrapCode.create({
        data: { email: parsed.data, codeHash: sha256(normalizeCode(code)), expiresAt },
      }),
    ]);
    await this.audit.record({ action: 'owner.bootstrap_code_issued', targetType: 'installation' });
    return { code, expiresAt };
  }

  /**
   * App: the signed-in user redeems the code. The code must match the user's verified
   * e-mail, be unused and unexpired, and no Owner may exist yet. All failures look the same.
   */
  async claim(auth: AuthContext, code: string, meta: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.userId } });
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED');
    if (!user.emailVerifiedAt) throw new ApiError(403, 'EMAIL_NOT_VERIFIED');

    const now = new Date();
    const promoted = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${OWNER_LOCK_KEY})`;
      if ((await tx.user.count({ where: { role: 'owner' } })) > 0) return false;
      const redeemed = await tx.ownerBootstrapCode.updateMany({
        where: {
          codeHash: sha256(normalizeCode(code)),
          email: user.email,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (redeemed.count !== 1) return false;
      await tx.user.update({ where: { id: user.id }, data: { role: 'owner' } });
      return true;
    });

    if (!promoted) {
      await this.audit.securityEvent({
        userId: user.id,
        type: 'owner.claim_failed',
        severity: 'warning',
        ...meta,
      });
      throw new ApiError(400, 'TOKEN_INVALID');
    }

    // The Owner gets the short privileged session limits and must set up 2FA next.
    const revoked = await this.sessions.revokeAllForUser(user.id, 'role_changed', auth.sessionId);
    await this.sessions.applyRoleLifetimes(auth.sessionId, 'owner');
    await this.audit.record({
      actorUserId: user.id,
      action: 'owner.role_granted',
      targetType: 'user',
      targetId: user.id,
    });
    await this.audit.securityEvent({
      userId: user.id,
      type: 'owner.role_granted',
      severity: 'critical',
      ...meta,
      metadata: { revokedSessions: revoked },
    });
    await this.auth.sendSecurityNotice(user, 'owner_role_granted');
  }

  /**
   * CLI (ADR-0014): removes the Owner's authenticator and recovery codes and signs out every
   * session. The password is unchanged; 2FA must be set up again at the next sign-in.
   */
  async resetOwnerMfa(): Promise<{ email: string; revokedSessions: number }> {
    const owner = await this.prisma.user.findFirst({ where: { role: 'owner' } });
    if (!owner) throw new OwnerCommandError('No Owner exists yet.');

    await this.mfa.remove(owner.id);
    const revokedSessions = await this.sessions.revokeAllForUser(owner.id, 'owner_mfa_reset');
    await this.audit.record({
      action: 'owner.mfa_reset_by_operator',
      targetType: 'user',
      targetId: owner.id,
    });
    await this.audit.securityEvent({
      userId: owner.id,
      type: 'owner.mfa_reset_by_operator',
      severity: 'critical',
      metadata: { revokedSessions },
    });
    await this.auth.sendSecurityNotice(owner, 'mfa_reset_by_operator');
    return { email: owner.email, revokedSessions };
  }

  private async ownerExists(): Promise<boolean> {
    return (await this.prisma.user.count({ where: { role: 'owner' } })) > 0;
  }
}

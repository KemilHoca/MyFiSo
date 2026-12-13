import { Inject, Injectable } from '@nestjs/common';
import { type MfaSetupResponse, RECOVERY_CODE_COUNT } from '@myfiso/domain';
import { generateSecret, generateURI, verify } from 'otplib';
import { ApiError } from '../common/api-error.js';
import { ENV } from '../config/config.module.js';
import { type Env, totpEncryptionKey } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import { generateCode, normalizeCode } from './one-time-code.js';
import { PasswordService } from './password.service.js';
import { open, seal } from './secret-box.js';

const ISSUER = 'MyFiSo';
/** One 30-second step either side, for clock drift between the phone and the server. */
const TOTP_TOLERANCE_SECONDS = 30;

/**
 * TOTP credentials (RFC 6238) and recovery codes. TOTP secrets are encrypted at rest;
 * recovery codes are stored as Argon2id hashes and shown to the user only once.
 */
@Injectable()
export class MfaService {
  private readonly key: Buffer;

  constructor(
    @Inject(ENV) env: Env,
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {
    this.key = totpEncryptionKey(env);
  }

  async isEnabled(userId: string): Promise<boolean> {
    const credential = await this.prisma.totpCredential.findUnique({ where: { userId } });
    return credential?.confirmedAt != null;
  }

  /** Starts (or restarts) enrolment. The credential stays inactive until confirmed. */
  async beginSetup(user: { id: string; email: string }): Promise<MfaSetupResponse> {
    if (await this.isEnabled(user.id)) throw new ApiError(409, 'MFA_ALREADY_ENABLED');
    const secret = generateSecret();
    const secretEncrypted = seal(this.key, secret, user.id);
    await this.prisma.totpCredential.upsert({
      where: { userId: user.id },
      create: { userId: user.id, secretEncrypted },
      update: { secretEncrypted, confirmedAt: null, lastUsedStep: null },
    });
    return {
      secret,
      otpauthUri: generateURI({ issuer: ISSUER, label: user.email, secret }),
    };
  }

  /** Activates a pending credential and returns a fresh set of recovery codes. */
  async confirmSetup(userId: string, code: string): Promise<string[]> {
    const credential = await this.prisma.totpCredential.findUnique({ where: { userId } });
    if (!credential) throw new ApiError(409, 'MFA_NOT_ENABLED');
    if (credential.confirmedAt) throw new ApiError(409, 'MFA_ALREADY_ENABLED');
    const step = await this.matchStep(credential, code);
    if (step === null) throw new ApiError(400, 'MFA_CODE_INVALID');

    const activated = await this.prisma.totpCredential.updateMany({
      where: { userId, confirmedAt: null },
      data: { confirmedAt: new Date(), lastUsedStep: step },
    });
    if (activated.count !== 1) throw new ApiError(409, 'MFA_ALREADY_ENABLED');
    return this.replaceRecoveryCodes(userId);
  }

  /** Verifies a code from the active authenticator. Each code is accepted only once. */
  async verifyTotp(userId: string, code: string): Promise<boolean> {
    const credential = await this.prisma.totpCredential.findUnique({ where: { userId } });
    if (!credential?.confirmedAt) return false;
    const step = await this.matchStep(credential, code);
    if (step === null) return false;
    // Conditional update: a concurrent request with the same code loses.
    const accepted = await this.prisma.totpCredential.updateMany({
      where: { userId, OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }] },
      data: { lastUsedStep: step },
    });
    return accepted.count === 1;
  }

  async consumeRecoveryCode(userId: string, code: string): Promise<boolean> {
    const normalized = normalizeCode(code);
    const unused = await this.prisma.recoveryCode.findMany({ where: { userId, usedAt: null } });
    for (const candidate of unused) {
      if (await this.passwords.verify(candidate.codeHash, normalized)) {
        const used = await this.prisma.recoveryCode.updateMany({
          where: { id: candidate.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        return used.count === 1;
      }
    }
    return false;
  }

  async regenerateRecoveryCodes(userId: string): Promise<string[]> {
    if (!(await this.isEnabled(userId))) throw new ApiError(409, 'MFA_NOT_ENABLED');
    return this.replaceRecoveryCodes(userId);
  }

  remainingRecoveryCodes(userId: string): Promise<number> {
    return this.prisma.recoveryCode.count({ where: { userId, usedAt: null } });
  }

  /** Removes the authenticator and every recovery code. */
  async remove(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.recoveryCode.deleteMany({ where: { userId } }),
      this.prisma.totpCredential.deleteMany({ where: { userId } }),
    ]);
  }

  private async matchStep(
    credential: { userId: string; secretEncrypted: string; lastUsedStep: number | null },
    code: string,
  ): Promise<number | null> {
    const secret = open(this.key, credential.secretEncrypted, credential.userId);
    const result = await verify({
      secret,
      token: code,
      epochTolerance: TOTP_TOLERANCE_SECONDS,
      ...(credential.lastUsedStep === null ? {} : { afterTimeStep: credential.lastUsedStep }),
    });
    if (!result.valid || !('timeStep' in result)) return null;
    return result.timeStep;
  }

  private async replaceRecoveryCodes(userId: string): Promise<string[]> {
    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => generateCode(10, 5));
    const hashes = await Promise.all(codes.map((code) => this.passwords.hash(normalizeCode(code))));
    await this.prisma.$transaction([
      this.prisma.recoveryCode.deleteMany({ where: { userId } }),
      this.prisma.recoveryCode.createMany({
        data: hashes.map((codeHash) => ({ userId, codeHash })),
      }),
    ]);
    return codes;
  }
}

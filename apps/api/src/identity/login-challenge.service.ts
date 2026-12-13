import { Injectable } from '@nestjs/common';
import type { ClientKind } from '@myfiso/domain';
import { PrismaService } from '../database/prisma.service.js';
import {
  formatSessionToken,
  hashesEqual,
  parseSessionToken,
  randomSecret,
  sha256,
} from './crypto.util.js';
import { LOGIN_CHALLENGE_MAX_ATTEMPTS, LOGIN_CHALLENGE_TTL_MS } from './session.policy.js';

export interface ActiveChallenge {
  id: string;
  userId: string;
  client: ClientKind;
  deviceName: string | null;
}

/**
 * "Password accepted, 2FA pending" state between the two login steps. The token has the
 * session token format (`<id>.<secret>`); only the secret's SHA-256 hash is stored.
 */
@Injectable()
export class LoginChallengeService {
  constructor(private readonly prisma: PrismaService) {}

  async issue(
    userId: string,
    client: ClientKind,
    deviceName: string | undefined,
  ): Promise<{ token: string; expiresAt: Date }> {
    const secret = randomSecret();
    const expiresAt = new Date(Date.now() + LOGIN_CHALLENGE_TTL_MS);
    const challenge = await this.prisma.loginChallenge.create({
      data: {
        userId,
        secretHash: sha256(secret),
        client,
        deviceName: deviceName ?? null,
        expiresAt,
      },
    });
    return { token: formatSessionToken(challenge.id, secret), expiresAt };
  }

  /** Returns the challenge only while it is unused, unexpired and under the attempt limit. */
  async find(token: string): Promise<ActiveChallenge | null> {
    const parsed = parseSessionToken(token);
    if (!parsed) return null;
    const challenge = await this.prisma.loginChallenge.findUnique({ where: { id: parsed.id } });
    if (!challenge || challenge.usedAt || challenge.expiresAt.getTime() <= Date.now()) return null;
    if (challenge.attempts >= LOGIN_CHALLENGE_MAX_ATTEMPTS) return null;
    if (!hashesEqual(challenge.secretHash, sha256(parsed.secret))) return null;
    return {
      id: challenge.id,
      userId: challenge.userId,
      client: challenge.client,
      deviceName: challenge.deviceName,
    };
  }

  async recordFailure(id: string): Promise<void> {
    await this.prisma.loginChallenge.update({
      where: { id },
      data: { attempts: { increment: 1 } },
    });
  }

  /** Single use: a concurrent second request with the same challenge gets `false`. */
  async consume(id: string): Promise<boolean> {
    const result = await this.prisma.loginChallenge.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: new Date() },
    });
    return result.count === 1;
  }
}

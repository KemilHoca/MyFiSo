import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { EmailTokenPurpose } from '../generated/prisma/client.js';
import { randomSecret, sha256 } from './crypto.util.js';

/** One-time, expiring tokens for e-mail links. Only hashes are stored. */
@Injectable()
export class EmailTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** Issues a new token and invalidates the user's other unused tokens of the same purpose. */
  async issue(
    userId: string,
    purpose: EmailTokenPurpose,
    ttlMs: number,
    newEmail?: string,
  ): Promise<string> {
    const token = randomSecret();
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.emailToken.updateMany({
        where: { userId, purpose, usedAt: null },
        data: { usedAt: now },
      }),
      this.prisma.emailToken.create({
        data: {
          userId,
          purpose,
          newEmail: newEmail ?? null,
          tokenHash: sha256(token),
          expiresAt: new Date(now.getTime() + ttlMs),
        },
      }),
    ]);
    return token;
  }

  /** Invalidates the user's unused tokens of one purpose (for example after an e-mail change). */
  async revokeUnused(userId: string, purpose: EmailTokenPurpose): Promise<void> {
    await this.prisma.emailToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: new Date() },
    });
  }

  /** Time the most recent token of this purpose was issued, for resend cooldowns. */
  async lastIssuedAt(userId: string, purpose: EmailTokenPurpose): Promise<Date | null> {
    const latest = await this.prisma.emailToken.findFirst({
      where: { userId, purpose },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    return latest?.createdAt ?? null;
  }

  /** Marks the token used and returns its user id, or null if invalid, used or expired. */
  async consume(token: string, purpose: EmailTokenPurpose): Promise<string | null> {
    return (await this.claim(token, purpose))?.userId ?? null;
  }

  /** Like `consume`, for `change_email` links: also returns the address being confirmed. */
  async consumeEmailChange(token: string): Promise<{ userId: string; newEmail: string } | null> {
    const record = await this.claim(token, 'change_email');
    return record?.newEmail ? { userId: record.userId, newEmail: record.newEmail } : null;
  }

  private async claim(token: string, purpose: EmailTokenPurpose) {
    const now = new Date();
    const record = await this.prisma.emailToken.findUnique({
      where: { tokenHash: sha256(token) },
      select: {
        id: true,
        userId: true,
        purpose: true,
        newEmail: true,
        usedAt: true,
        expiresAt: true,
      },
    });
    if (!record || record.purpose !== purpose || record.usedAt || record.expiresAt <= now) {
      return null;
    }
    // Atomic claim: a concurrent second use of the same link finds usedAt already set.
    const claimed = await this.prisma.emailToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: now },
    });
    return claimed.count === 1 ? record : null;
  }
}

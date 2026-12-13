import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { QueueService } from '../queue/queue.service.js';

export const PURGE_DELETED_ACCOUNTS_QUEUE = 'account.purge-deleted';
export const CLEANUP_EXPIRED_QUEUE = 'identity.cleanup-expired';

const DAY_MS = 24 * 3_600_000;
/** Ended sessions are kept this long for the user's security history, then removed. */
export const ENDED_SESSION_RETENTION_MS = 30 * DAY_MS;
/** Used or expired e-mail links, login challenges and Owner codes. */
export const SPENT_TOKEN_RETENTION_MS = 7 * DAY_MS;
const PURGE_BATCH = 100;

/**
 * Scheduled account jobs, run by the worker (ADR-0004):
 * - permanent deletion of accounts whose 14-day window has passed (PRD §5, threat model T17);
 * - removal of ended sessions and spent one-time tokens (data minimisation).
 * `now` is a parameter so tests can move time forward.
 */
@Injectable()
export class AccountMaintenanceService {
  private readonly logger = new Logger(AccountMaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
    queue: QueueService,
  ) {
    queue.define({
      name: PURGE_DELETED_ACCOUNTS_QUEUE,
      cron: '*/15 * * * *',
      options: { retryLimit: 3, deleteAfterSeconds: 86_400 },
    });
    queue.define({
      name: CLEANUP_EXPIRED_QUEUE,
      cron: '17 3 * * *',
      options: { retryLimit: 3, deleteAfterSeconds: 86_400 },
    });
    queue.handle(PURGE_DELETED_ACCOUNTS_QUEUE, async () => {
      await this.purgeDeletedAccounts();
    });
    queue.handle(CLEANUP_EXPIRED_QUEUE, async () => {
      await this.cleanupExpired();
    });
  }

  /** Deletes accounts whose deletion date has passed. Returns the number deleted. */
  async purgeDeletedAccounts(now = new Date()): Promise<number> {
    const due = await this.prisma.accountDeletionRequest.findMany({
      where: { scheduledFor: { lte: now } },
      orderBy: { scheduledFor: 'asc' },
      take: PURGE_BATCH,
      select: { userId: true },
    });
    let deleted = 0;
    for (const { userId } of due) {
      // Re-checked inside the transaction: a cancellation that won the race keeps the account.
      const user = await this.prisma.$transaction(async (tx) => {
        const pending = await tx.accountDeletionRequest.findFirst({
          where: { userId, scheduledFor: { lte: now } },
        });
        if (!pending) return null;
        return tx.user.delete({
          where: { id: userId },
          select: { id: true, email: true, locale: true },
        });
      });
      if (!user) continue;
      deleted += 1;
      // Rows that reference the user cascade. Audit and security rows keep only the id.
      await this.audit.record({ action: 'account.deleted', targetType: 'user', targetId: user.id });
      await this.mail.enqueue({
        to: user.email,
        locale: user.locale === 'en' ? 'en' : 'tr',
        template: 'security-notice',
        params: { kind: 'account_deleted', link: new URL('/', this.env.APP_ORIGIN).toString() },
      });
    }
    if (deleted > 0)
      this.logger.log(`Deleted ${String(deleted)} account(s) after the grace period`);
    return deleted;
  }

  async cleanupExpired(now = new Date()): Promise<Record<string, number>> {
    const endedBefore = new Date(now.getTime() - ENDED_SESSION_RETENTION_MS);
    const spentBefore = new Date(now.getTime() - SPENT_TOKEN_RETENTION_MS);
    const [sessions, emailTokens, challenges, ownerCodes] = await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: {
          OR: [
            { revokedAt: { lt: endedBefore } },
            { idleExpiresAt: { lt: endedBefore } },
            { absoluteExpiresAt: { lt: endedBefore } },
          ],
        },
      }),
      this.prisma.emailToken.deleteMany({
        where: { OR: [{ expiresAt: { lt: spentBefore } }, { usedAt: { lt: spentBefore } }] },
      }),
      this.prisma.loginChallenge.deleteMany({
        where: { OR: [{ expiresAt: { lt: spentBefore } }, { usedAt: { lt: spentBefore } }] },
      }),
      this.prisma.ownerBootstrapCode.deleteMany({
        where: { OR: [{ expiresAt: { lt: spentBefore } }, { usedAt: { lt: spentBefore } }] },
      }),
    ]);
    const counts = {
      sessions: sessions.count,
      emailTokens: emailTokens.count,
      loginChallenges: challenges.count,
      ownerBootstrapCodes: ownerCodes.count,
    };
    this.logger.log(`Removed expired identity records ${JSON.stringify(counts)}`);
    return counts;
  }
}

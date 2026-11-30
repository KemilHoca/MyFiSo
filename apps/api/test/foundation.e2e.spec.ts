import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { type INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuditService } from '../src/audit/audit.service.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';
import { WorkerModule } from '../src/worker.module.js';

// Runs against real PostgreSQL and Mailpit (local Docker or the CI service containers).
const databaseUrl = process.env['DATABASE_URL'];
const mailpitApi = process.env['MAILPIT_API_URL'];

interface MailpitSearch {
  messages: { ID: string; Subject: string }[];
}
interface MailpitMessage {
  Text: string;
  HTML: string;
}

async function waitForMessage(recipient: string, timeoutMs = 15_000): Promise<MailpitMessage> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(
      `${mailpitApi ?? ''}/api/v1/search?query=${encodeURIComponent(`to:"${recipient}"`)}`,
    );
    const result = (await search.json()) as MailpitSearch;
    const first = result.messages[0];
    if (first) {
      const message = await fetch(`${mailpitApi ?? ''}/api/v1/message/${first.ID}`);
      return (await message.json()) as MailpitMessage;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Timed out waiting for the e-mail in Mailpit');
}

describe.skipIf(!databaseUrl)('foundation (e2e, real PostgreSQL)', () => {
  let app: INestApplicationContext;

  beforeAll(async () => {
    // Nest types its options as classes; plain option objects are the documented usage.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    app = await NestFactory.createApplicationContext(WorkerModule, { logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('audit log and security events are append-only', async () => {
    const audit = app.get(AuditService);
    const prisma = app.get(PrismaService);
    const actorUserId = randomUUID();

    await audit.record({ actorUserId, action: 'test.append_only', metadata: { ok: true } });
    await audit.securityEvent({
      userId: actorUserId,
      type: 'test.append_only',
      severity: 'info',
      ipAddress: '::ffff:203.0.113.9',
    });

    const row = await prisma.auditLog.findFirstOrThrow({ where: { actorUserId } });
    const event = await prisma.securityEvent.findFirstOrThrow({ where: { userId: actorUserId } });
    expect(event.ipAddress).toBe('203.0.113.9');

    await expect(
      prisma.auditLog.update({ where: { id: row.id }, data: { action: 'tampered' } }),
    ).rejects.toThrow();
    await expect(prisma.auditLog.deleteMany({ where: { actorUserId } })).rejects.toThrow();
    await expect(
      prisma.securityEvent.deleteMany({ where: { userId: actorUserId } }),
    ).rejects.toThrow();
    await expect(prisma.$executeRawUnsafe('TRUNCATE "audit_log"')).rejects.toThrow();
  });

  it.skipIf(!mailpitApi)('delivers a queued e-mail through the worker to SMTP', async () => {
    const recipient = `e2e-${randomUUID()}@example.test`;
    const link = `http://localhost:8081/verify-email?token=${randomUUID()}`;

    await app.get(MailService).enqueue({
      to: recipient,
      locale: 'tr',
      template: 'email-verification',
      params: { link, expiresInHours: 24 },
    });

    const message = await waitForMessage(recipient);
    expect(message.Text).toContain(link);
  });
});

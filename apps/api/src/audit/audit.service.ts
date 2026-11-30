import { Injectable } from '@nestjs/common';
import { isIP } from 'node:net';
import { PrismaService } from '../database/prisma.service.js';
import type { AuditEntry, SecurityEventEntry } from './audit.types.js';

const USER_AGENT_MAX_LENGTH = 256;

/** Writes to the append-only audit log and security event tables (spec §6, §6.1). */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        ...(entry.metadata ? { metadata: entry.metadata } : {}),
      },
    });
  }

  async securityEvent(entry: SecurityEventEntry): Promise<void> {
    await this.prisma.securityEvent.create({
      data: {
        userId: entry.userId ?? null,
        type: entry.type,
        severity: entry.severity,
        ipAddress: normalizeIp(entry.ipAddress),
        userAgent: entry.userAgent ? entry.userAgent.slice(0, USER_AGENT_MAX_LENGTH) : null,
        ...(entry.metadata ? { metadata: entry.metadata } : {}),
      },
    });
  }
}

/** Accepts only valid IPv4/IPv6 literals (strips the IPv4-mapped IPv6 prefix). */
export function normalizeIp(value: string | null | undefined): string | null {
  if (!value) return null;
  const candidate =
    value.startsWith('::ffff:') && isIP(value.slice(7)) === 4 ? value.slice(7) : value;
  return isIP(candidate) === 0 ? null : candidate;
}

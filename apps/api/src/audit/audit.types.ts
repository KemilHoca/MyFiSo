/**
 * Metadata is restricted to scalar values so that no free text (song titles, lyrics,
 * prompts, e-mail bodies) can be attached by accident. Never put credentials here.
 */
export type AuditMetadata = Record<string, string | number | boolean | null>;

export type SecuritySeverity = 'info' | 'warning' | 'critical';

export interface AuditEntry {
  actorUserId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: AuditMetadata;
}

export interface SecurityEventEntry {
  userId?: string | null;
  type: string;
  severity: SecuritySeverity;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: AuditMetadata;
}

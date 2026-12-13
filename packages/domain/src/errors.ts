/**
 * Stable, machine-readable error codes. Clients translate them; messages are not shown to
 * users directly and never contain personal data.
 */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'CSRF_FAILED',
  'NOT_FOUND',
  'RATE_LIMITED',
  'INVALID_CREDENTIALS',
  'ACCOUNT_LOCKED',
  'EMAIL_NOT_VERIFIED',
  'CONSENT_REQUIRED',
  'PASSWORD_TOO_SHORT',
  'PASSWORD_TOO_LONG',
  'PASSWORD_TOO_COMMON',
  'TOKEN_INVALID',
  /** The action needs a password or 2FA confirmation from the last 10 minutes. */
  'REAUTH_REQUIRED',
  /** Owner/Admin must set up 2FA before doing anything else. */
  'MFA_SETUP_REQUIRED',
  'MFA_CODE_INVALID',
  'MFA_ALREADY_ENABLED',
  'MFA_NOT_ENABLED',
  /** Owner and Admin accounts cannot turn 2FA off. */
  'MFA_REQUIRED_FOR_ROLE',
  /** Field codes for profile updates. */
  'USERNAME_INVALID',
  'USERNAME_RESERVED',
  'USERNAME_TAKEN',
  'TEXT_TOO_LONG',
  'URL_INVALID',
  /** The new e-mail address is the current one. */
  'EMAIL_UNCHANGED',
  /** Deletion is scheduled; only cancelling it (and signing out) is allowed. */
  'ACCOUNT_DELETION_PENDING',
  /** The Owner account cannot be closed or deleted from the app (ADR-0014). */
  'OWNER_ACCOUNT_PROTECTED',
  'INTERNAL_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiErrorBody {
  code: ErrorCode;
  /** Field-level problems for `VALIDATION_FAILED`, keyed by dotted path. */
  fields?: Record<string, string>;
  /** For `ACCOUNT_LOCKED` and `RATE_LIMITED`. */
  retryAfterSeconds?: number;
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && (ERROR_CODES as readonly string[]).includes(value);
}

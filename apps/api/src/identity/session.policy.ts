import type { UserRole } from '@myfiso/domain';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface SessionLifetimes {
  idleMs: number;
  absoluteMs: number;
}

/** Approved in the v0.1 plan (2026-11-30). Privileged roles get much shorter sessions. */
export function lifetimesFor(role: UserRole): SessionLifetimes {
  return role === 'user'
    ? { idleMs: 30 * DAY, absoluteMs: 90 * DAY }
    : { idleMs: 12 * HOUR, absoluteMs: 7 * DAY };
}

export const ACCESS_TOKEN_TTL_MS = 15 * MINUTE;
/** `last_seen_at` is refreshed at most this often to avoid a write on every request. */
export const LAST_SEEN_UPDATE_INTERVAL_MS = 5 * MINUTE;

export const VERIFY_EMAIL_TTL_MS = 24 * HOUR;
export const RESET_PASSWORD_TTL_MS = 1 * HOUR;
/** A new reset or verification link is not issued more often than this per account. */
export const EMAIL_LINK_COOLDOWN_MS = 1 * MINUTE;

/** Critical actions need a password or 2FA confirmation this recent (threat model T13). */
export const REAUTH_WINDOW_MS = 10 * MINUTE;
/** Time to enter the 2FA code after the password was accepted. */
export const LOGIN_CHALLENGE_TTL_MS = 5 * MINUTE;
/** Wrong 2FA codes allowed per challenge before the password must be entered again. */
export const LOGIN_CHALLENGE_MAX_ATTEMPTS = 5;
/** Validity of the one-time code printed by `owner:bootstrap-code`. */
export const OWNER_BOOTSTRAP_CODE_TTL_MS = 30 * MINUTE;

export const LOCKOUT_THRESHOLD = 10;
const LOCKOUT_BASE_MS = 15 * MINUTE;
const LOCKOUT_MAX_MS = 24 * HOUR;

/** Lock duration after `failedCount` consecutive failures (doubles from the threshold). */
export function lockoutDurationMs(failedCount: number): number {
  if (failedCount < LOCKOUT_THRESHOLD) return 0;
  const exponent = Math.min(failedCount - LOCKOUT_THRESHOLD, 10);
  return Math.min(LOCKOUT_BASE_MS * 2 ** exponent, LOCKOUT_MAX_MS);
}

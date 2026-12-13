import { z } from 'zod';
import { codePointLength, emailSchema, localeSchema, type Locale, passwordSchema } from './auth.js';

// ---------------------------------------------------------------------------
// Profile (PRD §5). The profile is private to its owner in v1.0.0; there is no public page.
// ---------------------------------------------------------------------------

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const DISPLAY_NAME_MAX_LENGTH = 50;
export const BIO_MAX_LENGTH = 300;
export const SOCIAL_LINKS_MAX = 5;

const TURKISH_FOLD: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  I: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

/**
 * Canonical form used for uniqueness: Turkish letters folded to ASCII (`Şükrü` → `sukru`),
 * lower-cased, a leading `@` and surrounding spaces removed.
 */
export function normalizeUsername(value: string): string {
  return value
    .trim()
    .replace(/^@/, '')
    .replace(/[çÇğĞıIİöÖşŞüÜ]/g, (char) => TURKISH_FOLD[char] ?? char)
    .toLowerCase();
}

/** Names that could be mistaken for the service or its staff. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'api',
  'help',
  'me',
  'moderator',
  'myfiso',
  'owner',
  'root',
  'security',
  'settings',
  'staff',
  'support',
  'system',
]);

/**
 * 3–30 characters from `a-z 0-9 _ .`; starts and ends with a letter or digit; no `..`.
 * Uniqueness is checked by the server.
 */
export const usernameSchema = z
  .string()
  .max(64)
  .transform(normalizeUsername)
  .pipe(
    z
      .string()
      .regex(/^[a-z0-9](?:[a-z0-9_.]*[a-z0-9])?$/, { error: 'USERNAME_INVALID' })
      .min(USERNAME_MIN_LENGTH, { error: 'USERNAME_INVALID' })
      .max(USERNAME_MAX_LENGTH, { error: 'USERNAME_INVALID' })
      .refine((value) => !value.includes('..'), { error: 'USERNAME_INVALID' })
      .refine((value) => !RESERVED_USERNAMES.has(value.replace(/[._]/g, '')), {
        error: 'USERNAME_RESERVED',
      }),
  );

/** Trimmed text; an empty value clears the field (`null`). */
function optionalText(max: number) {
  return z
    .string()
    .transform((value) => value.trim())
    .refine((value) => codePointLength(value) <= max, { error: 'TEXT_TOO_LONG' })
    .transform((value) => (value === '' ? null : value))
    .nullable();
}

/** Only web links; other schemes (`javascript:`, `data:`) are refused. */
export const socialLinkSchema = z
  .string()
  .trim()
  .max(200, { error: 'URL_INVALID' })
  .pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: 'URL_INVALID' }));

/** Partial update: omitted fields stay as they are. */
export const updateProfileRequestSchema = z.object({
  username: usernameSchema.optional(),
  displayName: optionalText(DISPLAY_NAME_MAX_LENGTH).optional(),
  bio: optionalText(BIO_MAX_LENGTH).optional(),
  socialLinks: z.array(socialLinkSchema).max(SOCIAL_LINKS_MAX).optional(),
  locale: localeSchema.optional(),
});
export type UpdateProfileRequest = z.input<typeof updateProfileRequestSchema>;

export interface ProfileResponse {
  username: string | null;
  displayName: string | null;
  bio: string | null;
  socialLinks: string[];
  locale: Locale;
}

// ---------------------------------------------------------------------------
// Credentials. Both actions require a re-authentication from the last 10 minutes.
// ---------------------------------------------------------------------------

/** A confirmation link is sent to the new address; the old one is notified. */
export const changeEmailRequestSchema = z.object({ newEmail: emailSchema });
export type ChangeEmailRequest = z.input<typeof changeEmailRequestSchema>;

export const changePasswordRequestSchema = z.object({ newPassword: passwordSchema });
export type ChangePasswordRequest = z.input<typeof changePasswordRequestSchema>;

// ---------------------------------------------------------------------------
// Sessions and account lifecycle
// ---------------------------------------------------------------------------

export interface SessionInfo {
  id: string;
  client: 'web' | 'native';
  deviceName: string | null;
  /** Browser or app identification as sent by the client, truncated. */
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  /** The session making this request. */
  current: boolean;
}

const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
  [/okhttp|Expo|CFNetwork|Dalvik/, 'MyFiSo app'],
];

const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone|iPad|iOS/, 'iOS'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
];

/**
 * Short human label for a session: the device name the app sent, otherwise browser and
 * operating system guessed from the user agent (for example `Chrome · Windows`).
 */
export function describeDevice(deviceName: string | null, userAgent: string | null): string {
  if (deviceName) return deviceName;
  if (!userAgent) return '?';
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const parts = [browser, system].filter((part): part is string => part !== undefined);
  return parts.length > 0 ? parts.join(' · ') : userAgent.slice(0, 60);
}

export interface SessionListResponse {
  sessions: SessionInfo[];
}

export interface RevokedSessionsResponse {
  revoked: number;
}

/** Days between a deletion request and the permanent deletion (PRD §5). */
export const ACCOUNT_DELETION_GRACE_DAYS = 14;

export interface AccountDeletionResponse {
  scheduledFor: string;
}

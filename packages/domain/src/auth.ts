import { z } from 'zod';
import { LEGAL_DOCUMENTS } from './legal.js';

/** Owner decision (2026-11-30): minimum 8 characters, no composition rules (NIST 800-63B). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const SUPPORTED_LOCALES = ['tr', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const localeSchema = z.enum(SUPPORTED_LOCALES);

export const USER_ROLES = ['user', 'admin', 'owner'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** E-mail addresses are compared case-insensitively and stored normalized. */
export const emailSchema = z
  .string()
  .trim()
  .max(254)
  .transform((value) => value.toLowerCase())
  .pipe(z.email());

/**
 * Length is counted in Unicode code points so that Turkish characters and emoji count once.
 * The common-password check runs on the server only (it needs a large word list).
 */
export const passwordSchema = z
  .string()
  .refine((value) => codePointLength(value) >= PASSWORD_MIN_LENGTH, {
    error: 'PASSWORD_TOO_SHORT',
  })
  .refine((value) => codePointLength(value) <= PASSWORD_MAX_LENGTH, {
    error: 'PASSWORD_TOO_LONG',
  });

/** Number of Unicode code points (what users perceive as characters for most scripts). */
export function codePointLength(value: string): number {
  return Array.from(value).length;
}

/** Opaque tokens from e-mail links and session tokens; bounded to reject garbage early. */
export const opaqueTokenSchema = z
  .string()
  .min(20)
  .max(200)
  .regex(/^[A-Za-z0-9._-]+$/);

export const clientKindSchema = z.enum(['web', 'native']);
export type ClientKind = z.infer<typeof clientKindSchema>;

export const acceptedDocumentsSchema = z.object({
  terms: z.literal(LEGAL_DOCUMENTS.terms.version),
  privacy: z.literal(LEGAL_DOCUMENTS.privacy.version),
});

export const registerRequestSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  locale: localeSchema,
  acceptedDocuments: acceptedDocumentsSchema,
});
export type RegisterRequest = z.input<typeof registerRequestSchema>;

export const loginRequestSchema = z.object({
  email: emailSchema,
  // Any length is accepted at login so old passwords keep working if the policy changes.
  password: z.string().min(1).max(1024),
  client: clientKindSchema,
  deviceName: z.string().trim().min(1).max(100).optional(),
});
export type LoginRequest = z.input<typeof loginRequestSchema>;

export const emailOnlyRequestSchema = z.object({ email: emailSchema });
export type EmailOnlyRequest = z.input<typeof emailOnlyRequestSchema>;

export const tokenRequestSchema = z.object({ token: opaqueTokenSchema });
export type TokenRequest = z.input<typeof tokenRequestSchema>;

export const resetPasswordRequestSchema = z.object({
  token: opaqueTokenSchema,
  newPassword: passwordSchema,
});
export type ResetPasswordRequest = z.input<typeof resetPasswordRequestSchema>;

export const refreshRequestSchema = z.object({ refreshToken: opaqueTokenSchema });
export type RefreshRequest = z.input<typeof refreshRequestSchema>;

export const consentRequestSchema = z.object({ acceptedDocuments: acceptedDocumentsSchema });
export type ConsentRequest = z.input<typeof consentRequestSchema>;

/** Current user as returned by `GET /auth/me` and login. */
export interface MeResponse {
  id: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  locale: Locale;
  /** True when the user must accept a newer Terms/Privacy version before continuing. */
  consentRequired: boolean;
  createdAt: string;
}

/** Native clients only. Web clients receive HttpOnly cookies instead. */
export interface NativeTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
}

export interface LoginResponse {
  user: MeResponse;
  /** Present for native clients. */
  tokens?: NativeTokens;
  /** Present for web clients: send back in the `X-CSRF-Token` header. */
  csrfToken?: string;
}

export interface SessionResponse {
  user: MeResponse;
  csrfToken?: string;
}

/** Returned by endpoints that must not reveal whether an account exists. */
export interface AcceptedResponse {
  status: 'accepted';
}

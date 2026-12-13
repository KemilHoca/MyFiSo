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

// ---------------------------------------------------------------------------
// Two-factor authentication (TOTP, RFC 6238) and recovery codes.
// ---------------------------------------------------------------------------

export const RECOVERY_CODE_COUNT = 10;

/** Six digits; spaces are tolerated because authenticator apps display `123 456`. */
export const totpCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ''))
  .pipe(z.string().regex(/^\d{6}$/, { error: 'MFA_CODE_INVALID' }));

/**
 * Recovery codes are 10 Crockford base32 characters shown as `XXXXX-XXXXX`. Input is
 * normalized: case, spaces and hyphens do not matter.
 */
export const recoveryCodeSchema = z
  .string()
  .max(40)
  .transform((value) => value.toUpperCase().replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^[0-9A-HJKMNP-TV-Z]{10}$/, { error: 'MFA_CODE_INVALID' }));

/** Second login step, after the password was accepted. */
export const loginMfaRequestSchema = z.discriminatedUnion('method', [
  z.object({ challengeToken: opaqueTokenSchema, method: z.literal('totp'), code: totpCodeSchema }),
  z.object({
    challengeToken: opaqueTokenSchema,
    method: z.literal('recovery_code'),
    code: recoveryCodeSchema,
  }),
]);
export type LoginMfaRequest = z.input<typeof loginMfaRequestSchema>;

/** Confirms the user's identity again before a critical action (threat model T13). */
export const reauthenticateRequestSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('password'), password: z.string().min(1).max(1024) }),
  z.object({ method: z.literal('totp'), code: totpCodeSchema }),
]);
export type ReauthenticateRequest = z.input<typeof reauthenticateRequestSchema>;

export const mfaConfirmRequestSchema = z.object({ code: totpCodeSchema });
export type MfaConfirmRequest = z.input<typeof mfaConfirmRequestSchema>;

/** One-time code printed by the `owner:bootstrap-code` server command (ADR-0014). */
export const ownerClaimRequestSchema = z.object({
  code: z
    .string()
    .max(40)
    .transform((value) => value.toUpperCase().replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^[0-9A-HJKMNP-TV-Z]{12}$/, { error: 'TOKEN_INVALID' })),
});
export type OwnerClaimRequest = z.input<typeof ownerClaimRequestSchema>;

export interface MfaSetupResponse {
  /** Base32 secret for manual entry in the authenticator app. */
  secret: string;
  /** `otpauth://` URI; the client renders it as a QR code. */
  otpauthUri: string;
}

/** Shown once; the server keeps only hashes. */
export interface RecoveryCodesResponse {
  recoveryCodes: string[];
}

/** Current user as returned by `GET /auth/session` and login. */
export interface MeResponse {
  id: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  locale: Locale;
  /** True when the user must accept a newer Terms/Privacy version before continuing. */
  consentRequired: boolean;
  mfaEnabled: boolean;
  /** Owner/Admin without 2FA: every other action is refused until 2FA is set up. */
  mfaSetupRequired: boolean;
  /** Unused recovery codes left; 0 when 2FA is off. */
  recoveryCodesRemaining: number;
  username: string | null;
  /** Set while a deletion request can still be cancelled; ISO time of the deletion. */
  deletionScheduledFor: string | null;
  createdAt: string;
}

/** Native clients only. Web clients receive HttpOnly cookies instead. */
export interface NativeTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
}

export interface AuthenticatedLoginResponse {
  status: 'authenticated';
  user: MeResponse;
  /** Present for native clients. */
  tokens?: NativeTokens;
  /** Present for web clients: send back in the `X-CSRF-Token` header. */
  csrfToken?: string;
}

/** Password accepted; finish with `POST /auth/login/mfa` before the challenge expires. */
export interface MfaRequiredLoginResponse {
  status: 'mfa_required';
  challengeToken: string;
  challengeExpiresAt: string;
}

export type LoginResponse = AuthenticatedLoginResponse | MfaRequiredLoginResponse;

export interface SessionResponse {
  user: MeResponse;
  csrfToken?: string;
}

/** Returned by endpoints that must not reveal whether an account exists. */
export interface AcceptedResponse {
  status: 'accepted';
}

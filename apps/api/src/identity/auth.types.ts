import type { ClientKind, UserRole } from '@myfiso/domain';

/** Authenticated caller, attached to the request by `AuthGuard`. */
export interface AuthContext {
  userId: string;
  sessionId: string;
  role: UserRole;
  emailVerified: boolean;
  /** A confirmed TOTP authenticator exists. */
  mfaEnabled: boolean;
  client: ClientKind;
}

/** Request facts recorded with sessions and security events. */
export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

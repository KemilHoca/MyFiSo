import type {
  AcceptedResponse,
  AccountDeletionResponse,
  ChangeEmailRequest,
  ChangePasswordRequest,
  ConsentRequest,
  EmailOnlyRequest,
  LoginMfaRequest,
  LoginRequest,
  LoginResponse,
  MfaConfirmRequest,
  MfaSetupResponse,
  NativeTokens,
  OwnerClaimRequest,
  ProfileResponse,
  ReauthenticateRequest,
  RecoveryCodesResponse,
  RegisterRequest,
  ResetPasswordRequest,
  RevokedSessionsResponse,
  SessionListResponse,
  SessionResponse,
  TokenRequest,
  UpdateProfileRequest,
} from '@myfiso/domain';
import { Platform } from 'react-native';

import { tokenStore } from '@/auth/token-store';
import { API_URL } from '@/config';

import { ApiRequestError } from './errors';

const IS_WEB = Platform.OS === 'web';
type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';
const ACCESS_TOKEN_MARGIN_MS = 30_000;

/**
 * Thin typed client over the `@myfiso/domain` contracts.
 * - Web: HttpOnly session cookie + CSRF token kept in memory (double submit).
 * - Native: short-lived access token in memory, refresh token in SecureStore, rotated
 *   on every refresh. Refreshes are serialized because the server treats a replayed
 *   refresh token as theft.
 */
class ApiClient {
  private csrfToken: string | null = null;
  private accessToken: { value: string; expiresAt: number } | null = null;
  private refreshing: Promise<boolean> | null = null;

  register(body: RegisterRequest) {
    return this.request<AcceptedResponse>('POST', '/auth/register', body, { auth: false });
  }

  verifyEmail(body: TokenRequest) {
    return this.request<void>('POST', '/auth/verify-email', body, { auth: false });
  }

  resendVerification(body: EmailOnlyRequest) {
    return this.request<AcceptedResponse>('POST', '/auth/resend-verification', body, {
      auth: false,
    });
  }

  forgotPassword(body: EmailOnlyRequest) {
    return this.request<AcceptedResponse>('POST', '/auth/password/forgot', body, { auth: false });
  }

  resetPassword(body: ResetPasswordRequest) {
    return this.request<void>('POST', '/auth/password/reset', body, { auth: false });
  }

  async login(body: Omit<LoginRequest, 'client'>): Promise<LoginResponse> {
    const response = await this.request<LoginResponse>(
      'POST',
      '/auth/login',
      { ...body, client: IS_WEB ? 'web' : 'native' },
      { auth: false },
    );
    return this.acceptLogin(response);
  }

  /** Second login step for accounts with 2FA. */
  async loginMfa(body: LoginMfaRequest): Promise<LoginResponse> {
    const response = await this.request<LoginResponse>('POST', '/auth/login/mfa', body, {
      auth: false,
    });
    return this.acceptLogin(response);
  }

  reauthenticate(body: ReauthenticateRequest) {
    return this.request<void>('POST', '/auth/reauthenticate', body);
  }

  startMfaSetup() {
    return this.request<MfaSetupResponse>('POST', '/auth/2fa/setup');
  }

  confirmMfaSetup(body: MfaConfirmRequest) {
    return this.request<RecoveryCodesResponse>('POST', '/auth/2fa/confirm', body);
  }

  regenerateRecoveryCodes() {
    return this.request<RecoveryCodesResponse>('POST', '/auth/2fa/recovery-codes');
  }

  disableMfa() {
    return this.request<void>('POST', '/auth/2fa/disable');
  }

  claimOwner(body: OwnerClaimRequest) {
    return this.request<void>('POST', '/auth/owner/claim', body);
  }

  profile() {
    return this.request<ProfileResponse>('GET', '/account/profile');
  }

  updateProfile(body: UpdateProfileRequest) {
    return this.request<ProfileResponse>('PATCH', '/account/profile', body);
  }

  changeEmail(body: ChangeEmailRequest) {
    return this.request<AcceptedResponse>('POST', '/account/email', body);
  }

  /** Opened from the link sent to the new address; works without a session. */
  confirmEmailChange(body: TokenRequest) {
    return this.request<void>('POST', '/account/email/confirm', body, { auth: false });
  }

  changePassword(body: ChangePasswordRequest) {
    return this.request<void>('POST', '/account/password', body);
  }

  sessions() {
    return this.request<SessionListResponse>('GET', '/account/sessions');
  }

  async revokeSession(id: string, current: boolean): Promise<void> {
    await this.request<void>('DELETE', `/account/sessions/${encodeURIComponent(id)}`);
    if (current) await this.clearLocalSession();
  }

  revokeOtherSessions() {
    return this.request<RevokedSessionsResponse>('POST', '/account/sessions/revoke-others');
  }

  async deactivateAccount(): Promise<void> {
    await this.request<void>('POST', '/account/deactivate');
    await this.clearLocalSession();
  }

  requestAccountDeletion() {
    return this.request<AccountDeletionResponse>('POST', '/account/deletion');
  }

  cancelAccountDeletion() {
    return this.request<void>('POST', '/account/deletion/cancel');
  }

  private async acceptLogin(response: LoginResponse): Promise<LoginResponse> {
    if (response.status === 'authenticated') {
      if (response.csrfToken) this.csrfToken = response.csrfToken;
      if (response.tokens) await this.storeTokens(response.tokens);
    }
    return response;
  }

  /** Restores the session on start-up. Returns null when signed out. */
  async restoreSession(): Promise<SessionResponse | null> {
    if (!IS_WEB && !(await tokenStore.getRefreshToken())) return null;
    try {
      const session = await this.request<SessionResponse>('GET', '/auth/session');
      if (session.csrfToken) this.csrfToken = session.csrfToken;
      return session;
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        await this.clearLocalSession();
        return null;
      }
      throw error;
    }
  }

  session() {
    return this.request<SessionResponse>('GET', '/auth/session');
  }

  acceptConsent(body: ConsentRequest) {
    return this.request<void>('POST', '/auth/consent', body);
  }

  async logout(): Promise<void> {
    try {
      await this.request<void>('POST', '/auth/logout');
    } finally {
      await this.clearLocalSession();
    }
  }

  async clearLocalSession(): Promise<void> {
    this.csrfToken = null;
    this.accessToken = null;
    await tokenStore.clear();
  }

  private async storeTokens(tokens: NativeTokens): Promise<void> {
    this.accessToken = {
      value: tokens.accessToken,
      expiresAt: Date.parse(tokens.accessTokenExpiresAt),
    };
    await tokenStore.setRefreshToken(tokens.refreshToken);
  }

  private refreshAccessToken(): Promise<boolean> {
    this.refreshing ??= (async () => {
      try {
        const refreshToken = await tokenStore.getRefreshToken();
        if (!refreshToken) return false;
        const tokens = await this.send<NativeTokens>('POST', '/auth/refresh', { refreshToken }, {});
        await this.storeTokens(tokens);
        return true;
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          await this.clearLocalSession();
          return false;
        }
        throw error;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options: { auth?: boolean } = {},
  ): Promise<T> {
    const authenticated = options.auth !== false;
    const headers: Record<string, string> = {};

    if (authenticated && IS_WEB && method !== 'GET' && this.csrfToken) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }
    if (authenticated && !IS_WEB) {
      if (!this.accessToken || this.accessToken.expiresAt - ACCESS_TOKEN_MARGIN_MS < Date.now()) {
        if (!(await this.refreshAccessToken())) {
          throw new ApiRequestError(401, 'UNAUTHENTICATED');
        }
      }
      if (this.accessToken) headers['Authorization'] = `Bearer ${this.accessToken.value}`;
    }

    try {
      return await this.send<T>(method, path, body, headers);
    } catch (error) {
      // An access token can be revoked early (e.g. after a refresh elsewhere); retry once.
      if (
        authenticated &&
        !IS_WEB &&
        error instanceof ApiRequestError &&
        error.status === 401 &&
        (await this.refreshAccessToken()) &&
        this.accessToken
      ) {
        headers['Authorization'] = `Bearer ${this.accessToken.value}`;
        return this.send<T>(method, path, body, headers);
      }
      throw error;
    }
  }

  private async send<T>(
    method: HttpMethod,
    path: string,
    body: unknown,
    headers: Record<string, string>,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${API_URL}/api/v1${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        credentials: IS_WEB ? 'include' : 'omit',
      });
    } catch {
      throw ApiRequestError.network();
    }
    if (response.status === 204) return undefined as T;
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) throw ApiRequestError.fromResponse(response.status, json);
    return json as T;
  }
}

export const api = new ApiClient();

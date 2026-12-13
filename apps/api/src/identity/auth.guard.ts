import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiError } from '../common/api-error.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { AuthContext } from './auth.types.js';
import { cookieNames, readCookie } from './cookies.js';
import { hashesEqual } from './crypto.util.js';
import {
  ALLOW_DURING_DELETION_PENDING,
  ALLOW_DURING_MFA_SETUP,
  type AuthenticatedRequest,
  IS_PUBLIC,
  REQUIRE_VERIFIED_EMAIL,
} from './decorators.js';
import { SessionService } from './session.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Global authentication (deny by default). Native clients send `Authorization: Bearer`;
 * web clients send the session cookie, plus `X-CSRF-Token` and a matching `Origin` on
 * state-changing requests.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const auth = await this.authenticate(request);
    request.auth = auth;

    // PRD §5: 2FA is mandatory for Owner and Admin (threat model T11, T12).
    if (auth.role !== 'user' && !auth.mfaEnabled && !this.flag(context, ALLOW_DURING_MFA_SETUP)) {
      throw new ApiError(403, 'MFA_SETUP_REQUIRED');
    }
    if (auth.deletionPending && !this.flag(context, ALLOW_DURING_DELETION_PENDING)) {
      throw new ApiError(403, 'ACCOUNT_DELETION_PENDING');
    }
    if (!auth.emailVerified && this.flag(context, REQUIRE_VERIFIED_EMAIL)) {
      throw new ApiError(403, 'EMAIL_NOT_VERIFIED');
    }
    return true;
  }

  private flag(context: ExecutionContext, key: string): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    );
  }

  private async authenticate(request: AuthenticatedRequest): Promise<AuthContext> {
    const authorization = request.headers.authorization;
    if (authorization?.startsWith('Bearer ')) {
      const auth = await this.sessions.authenticateAccess(authorization.slice(7).trim());
      if (!auth) throw new ApiError(401, 'UNAUTHENTICATED');
      return auth;
    }

    const names = cookieNames(this.env);
    const sessionCookie = readCookie(request, names.session);
    if (!sessionCookie) throw new ApiError(401, 'UNAUTHENTICATED');

    if (!SAFE_METHODS.has(request.method)) this.assertCsrf(request, names.csrf);

    const auth = await this.sessions.authenticateCookie(sessionCookie);
    if (!auth) throw new ApiError(401, 'UNAUTHENTICATED');
    return auth;
  }

  private assertCsrf(request: AuthenticatedRequest, csrfCookieName: string): void {
    const origin = request.headers.origin;
    if (origin !== undefined && origin !== new URL(this.env.APP_ORIGIN).origin) {
      throw new ApiError(403, 'CSRF_FAILED');
    }
    const header = request.headers['x-csrf-token'];
    const cookie = readCookie(request, csrfCookieName);
    if (typeof header !== 'string' || !cookie || !hashesEqual(header, cookie)) {
      throw new ApiError(403, 'CSRF_FAILED');
    }
  }
}

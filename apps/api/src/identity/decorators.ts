import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { normalizeIp } from '../audit/audit.service.js';

export const IS_PUBLIC = 'myfiso:isPublic';

/** Marks a route as reachable without a session. Everything else requires authentication. */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC, true);

export const ALLOW_DURING_MFA_SETUP = 'myfiso:allowDuringMfaSetup';

/**
 * Owner/Admin accounts without 2FA may call only routes marked with this decorator
 * (session, logout, 2FA setup); everything else answers `MFA_SETUP_REQUIRED`.
 */
export const AllowDuringMfaSetup = (): MethodDecorator & ClassDecorator =>
  SetMetadata(ALLOW_DURING_MFA_SETUP, true);

export type AuthenticatedRequest = Request & { auth?: AuthContext };

/** The authenticated caller (only on non-public routes). */
export const CurrentAuth = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!request.auth) throw new Error('CurrentAuth used on a public route');
  return request.auth;
});

export function requestMeta(req: Request): RequestMeta {
  const userAgent = req.headers['user-agent'];
  return { ipAddress: normalizeIp(req.ip), userAgent: userAgent ?? null };
}

/** Request metadata (IP, user agent) for sessions and security events. */
export const Meta = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>
  requestMeta(ctx.switchToHttp().getRequest<Request>()),
);

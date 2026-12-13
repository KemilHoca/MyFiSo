import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env.js';

/**
 * `__Host-` cookies are bound to the API host, path `/` and HTTPS. Browsers treat
 * http://localhost as secure, so the prefix also works in local development.
 */
export function cookieNames(env: Pick<Env, 'COOKIE_SECURE'>) {
  const prefix = env.COOKIE_SECURE ? '__Host-' : '';
  return { session: `${prefix}myfiso_session`, csrf: `${prefix}myfiso_csrf` } as const;
}

function baseOptions(env: Pick<Env, 'COOKIE_SECURE'>): CookieOptions {
  return { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: 'lax', path: '/' };
}

export function setSessionCookies(
  res: Response,
  env: Pick<Env, 'COOKIE_SECURE'>,
  values: { session: string; csrf: string; expiresAt: Date },
): void {
  const names = cookieNames(env);
  const options = { ...baseOptions(env), expires: values.expiresAt };
  res.cookie(names.session, values.session, options);
  // Also HttpOnly: the client receives the CSRF token in the response body (double submit).
  res.cookie(names.csrf, values.csrf, options);
}

export function clearSessionCookies(res: Response, env: Pick<Env, 'COOKIE_SECURE'>): void {
  const names = cookieNames(env);
  res.clearCookie(names.session, baseOptions(env));
  res.clearCookie(names.csrf, baseOptions(env));
}

export function readCookie(req: Request, name: string): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Options as PinoHttpOptions } from 'pino-http';
import type { Env } from '../config/env.js';

export const REDACTED = '[REDACTED]';

/**
 * Log redaction (spec §6, §10; TD-6). Credentials, tokens and e-mail addresses must never
 * reach the logs. Request bodies are not logged at all; these paths cover headers and any
 * object a developer passes to the logger by mistake (one and two levels deep).
 */
const SENSITIVE_KEYS = [
  'password',
  'currentPassword',
  'newPassword',
  'token',
  'accessToken',
  'refreshToken',
  'sessionToken',
  'csrfToken',
  'totpCode',
  'totp',
  'recoveryCode',
  'secret',
  'email',
] as const;

export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  ...SENSITIVE_KEYS,
  ...SENSITIVE_KEYS.map((key) => `*.${key}`),
  ...SENSITIVE_KEYS.map((key) => `*.*.${key}`),
];

const HEALTH_PATH = /\/health(\/ready)?$/;

/** Drops the query string: verification and reset links carry tokens there. */
export function stripQuery(url: string | undefined): string | undefined {
  if (url === undefined) return undefined;
  const index = url.indexOf('?');
  return index === -1 ? url : url.slice(0, index);
}

export function buildPinoHttpOptions(env: Pick<Env, 'LOG_LEVEL'>): PinoHttpOptions {
  return {
    level: env.LOG_LEVEL,
    redact: { paths: REDACT_PATHS, censor: REDACTED },
    autoLogging: {
      // Health probes run every few seconds; logging them only adds noise.
      ignore: (req: IncomingMessage) => HEALTH_PATH.test(stripQuery(req.url) ?? ''),
    },
    serializers: {
      req: (req: IncomingMessage & { id?: unknown }) => ({
        id: req.id,
        method: req.method,
        url: stripQuery(req.url),
      }),
      res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
    },
  };
}

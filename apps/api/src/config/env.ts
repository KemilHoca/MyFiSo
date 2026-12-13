import { z } from 'zod';

const booleanFlag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    API_DOCS_ENABLED: booleanFlag,
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    /** Public origin of the client app; used for links in e-mails. */
    APP_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:8081'),
    SMTP_HOST: z.string().min(1).default('localhost'),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    /** `true` for implicit TLS (port 465); STARTTLS is negotiated automatically otherwise. */
    SMTP_SECURE: booleanFlag,
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASSWORD: z.string().min(1).optional(),
    MAIL_FROM: z.string().min(3).default('MyFiSo <no-reply@myfiso.localhost>'),
    /** Keep `true` everywhere; browsers treat http://localhost as a secure context. */
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    /** Set to `true` only behind a trusted reverse proxy that sets X-Forwarded-For. */
    TRUST_PROXY: booleanFlag,
    RATE_LIMIT_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    /**
     * Base64 of 32 random bytes; encrypts TOTP secrets at rest. Required in production.
     * Losing it makes every enrolled authenticator unusable, so it must be backed up.
     */
    TOTP_ENCRYPTION_KEY: z
      .string()
      .refine((value) => decodeKey(value) !== null, { error: 'Must be base64 of 32 bytes' })
      .optional(),
  })
  .refine((env) => env.RATE_LIMIT_ENABLED || env.NODE_ENV === 'test', {
    path: ['RATE_LIMIT_ENABLED'],
    error: 'Rate limiting can only be disabled in tests',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.TOTP_ENCRYPTION_KEY !== undefined, {
    path: ['TOTP_ENCRYPTION_KEY'],
    error: 'Required in production',
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Development and tests fall back to a fixed, publicly known key so that a fresh checkout
 * works without setup. Production refuses to start without its own key.
 */
const DEVELOPMENT_TOTP_KEY = Buffer.from('myfiso-dev-only-totp-key-0000000', 'utf8');

function decodeKey(value: string): Buffer | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const key = Buffer.from(value, 'base64');
  return key.length === 32 ? key : null;
}

export function totpEncryptionKey(env: Env): Buffer {
  const key = env.TOTP_ENCRYPTION_KEY ? decodeKey(env.TOTP_ENCRYPTION_KEY) : null;
  if (key) return key;
  if (env.NODE_ENV === 'production') throw new Error('TOTP_ENCRYPTION_KEY is required');
  return DEVELOPMENT_TOTP_KEY;
}

/**
 * Validates process environment at startup. Error messages list variable names only,
 * never their values, so secrets cannot leak into logs.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid or missing environment variables: ${fields}`);
  }
  return result.data;
}

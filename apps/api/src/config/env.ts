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
  })
  .refine((env) => env.RATE_LIMIT_ENABLED || env.NODE_ENV === 'test', {
    path: ['RATE_LIMIT_ENABLED'],
    error: 'Rate limiting can only be disabled in tests',
  });

export type Env = z.infer<typeof envSchema>;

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

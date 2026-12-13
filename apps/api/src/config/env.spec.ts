import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadEnv, totpEncryptionKey } from './env.js';

const validDatabaseUrl = 'postgresql://user:secret-value@localhost:5432/myfiso';

describe('loadEnv', () => {
  it('applies defaults for optional variables', () => {
    const env = loadEnv({ DATABASE_URL: validDatabaseUrl });
    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL: validDatabaseUrl,
      API_DOCS_ENABLED: false,
      LOG_LEVEL: 'info',
      APP_ORIGIN: 'http://localhost:8081',
      SMTP_HOST: 'localhost',
      SMTP_PORT: 1025,
      SMTP_SECURE: false,
      MAIL_FROM: 'MyFiSo <no-reply@myfiso.localhost>',
      COOKIE_SECURE: true,
      TRUST_PROXY: false,
      RATE_LIMIT_ENABLED: true,
    });
  });

  it('parses explicit values', () => {
    const env = loadEnv({
      DATABASE_URL: validDatabaseUrl,
      NODE_ENV: 'production',
      PORT: '8080',
      API_DOCS_ENABLED: 'true',
      TOTP_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    });
    expect(env.PORT).toBe(8080);
    expect(env.API_DOCS_ENABLED).toBe(true);
    expect(env.NODE_ENV).toBe('production');
  });

  it('rejects a missing or non-PostgreSQL database URL', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(/DATABASE_URL/);
  });

  it('never includes variable values in error messages', () => {
    const run = () => loadEnv({ DATABASE_URL: validDatabaseUrl, PORT: 'not-a-port-secret-value' });
    expect(run).toThrow(/PORT/);
    expect(run).not.toThrow(/secret-value/);
  });

  it('requires a 32-byte TOTP encryption key in production only', () => {
    const key = randomBytes(32).toString('base64');
    expect(() => loadEnv({ DATABASE_URL: validDatabaseUrl, NODE_ENV: 'production' })).toThrow(
      /TOTP_ENCRYPTION_KEY/,
    );
    const production = loadEnv({
      DATABASE_URL: validDatabaseUrl,
      NODE_ENV: 'production',
      TOTP_ENCRYPTION_KEY: key,
    });
    expect(totpEncryptionKey(production)).toEqual(Buffer.from(key, 'base64'));

    expect(() =>
      loadEnv({
        DATABASE_URL: validDatabaseUrl,
        TOTP_ENCRYPTION_KEY: randomBytes(16).toString('base64'),
      }),
    ).toThrow(/TOTP_ENCRYPTION_KEY/);
    expect(totpEncryptionKey(loadEnv({ DATABASE_URL: validDatabaseUrl }))).toHaveLength(32);
  });

  it('allows disabling rate limiting only in tests', () => {
    expect(() =>
      loadEnv({
        DATABASE_URL: validDatabaseUrl,
        NODE_ENV: 'production',
        RATE_LIMIT_ENABLED: 'false',
      }),
    ).toThrow(/RATE_LIMIT_ENABLED/);
    expect(
      loadEnv({ DATABASE_URL: validDatabaseUrl, NODE_ENV: 'test', RATE_LIMIT_ENABLED: 'false' })
        .RATE_LIMIT_ENABLED,
    ).toBe(false);
  });
});

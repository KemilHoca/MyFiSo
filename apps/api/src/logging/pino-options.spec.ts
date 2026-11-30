import type { IncomingMessage } from 'node:http';
import { Writable } from 'node:stream';
import { pino } from 'pino';
import { describe, expect, it } from 'vitest';
import { buildPinoHttpOptions, REDACT_PATHS, REDACTED, stripQuery } from './pino-options.js';

function captureLogger(): { logger: pino.Logger; lines: () => string } {
  let output = '';
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  const logger = pino({ level: 'info', redact: { paths: REDACT_PATHS, censor: REDACTED } }, stream);
  return { logger, lines: () => output };
}

describe('log redaction', () => {
  it('censors credentials, tokens and e-mail addresses at any of the first three levels', () => {
    const { logger, lines } = captureLogger();
    logger.info(
      {
        password: 'hunter2-secret',
        user: { email: 'person@example.com', token: 'tok-secret' },
        body: { nested: { refreshToken: 'refresh-secret', totpCode: '123456' } },
      },
      'login attempt',
    );
    const text = lines();
    expect(text).not.toMatch(/hunter2-secret|person@example\.com|tok-secret|refresh-secret|123456/);
    expect(text).toContain(REDACTED);
    expect(text).toContain('login attempt');
  });

  it('censors authorization and cookie headers', () => {
    const { logger, lines } = captureLogger();
    logger.info({
      req: { headers: { authorization: 'Bearer abc-secret', cookie: 'sid=cookie-secret' } },
      res: { headers: { 'set-cookie': 'sid=set-secret' } },
    });
    expect(lines()).not.toMatch(/abc-secret|cookie-secret|set-secret/);
  });

  it('drops query strings from logged URLs', () => {
    expect(stripQuery('/api/v1/auth/verify?token=abc')).toBe('/api/v1/auth/verify');
    expect(stripQuery('/api/v1/health')).toBe('/api/v1/health');
    expect(stripQuery(undefined)).toBeUndefined();
  });
});

describe('request auto-logging', () => {
  it('skips health probes but logs other requests', () => {
    const { autoLogging } = buildPinoHttpOptions({ LOG_LEVEL: 'info' });
    const ignore = typeof autoLogging === 'object' ? autoLogging.ignore : undefined;
    const request = (url: string): IncomingMessage =>
      Object.assign(Object.create(null) as IncomingMessage, { url });
    expect(ignore?.(request('/api/v1/health'))).toBe(true);
    expect(ignore?.(request('/api/v1/health/ready?x=1'))).toBe(true);
    expect(ignore?.(request('/api/v1/auth/login'))).toBe(false);
  });
});

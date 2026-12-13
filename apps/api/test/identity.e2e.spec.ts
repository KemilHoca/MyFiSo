import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  type ApiErrorBody,
  LEGAL_DOCUMENTS,
  type AuthenticatedLoginResponse,
  type NativeTokens,
  type SessionResponse,
} from '@myfiso/domain';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';
import type { MailJob } from '../src/mail/mail.types.js';

// Runs against a real PostgreSQL instance (local Docker or the CI service container).
const databaseUrl = process.env['DATABASE_URL'];
const APP_ORIGIN = 'http://localhost:8081';

type Server = Parameters<typeof request>[0];

describe.skipIf(!databaseUrl)('identity (e2e, real PostgreSQL)', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  const sent: MailJob[] = [];

  beforeAll(async () => {
    process.env['RATE_LIMIT_ENABLED'] = 'false';
    process.env['APP_ORIGIN'] = APP_ORIGIN;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        enqueue: (job: MailJob) => {
          sent.push(job);
          return Promise.resolve();
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
    delete process.env['RATE_LIMIT_ENABLED'];
  });

  const newEmail = () => `e2e-${randomUUID()}@example.test`;
  const password = 'müzik kütüphanem 2026';
  const acceptedDocuments = {
    terms: LEGAL_DOCUMENTS.terms.version,
    privacy: LEGAL_DOCUMENTS.privacy.version,
  };

  function lastMail(to: string, template: MailJob['template']): MailJob {
    const mail = sent.filter((m) => m.to === to && m.template === template).at(-1);
    if (!mail) throw new Error(`No ${template} e-mail for ${to}`);
    return mail;
  }

  function tokenFrom(mail: MailJob): string {
    const link = 'link' in mail.params ? mail.params.link : '';
    const token = new URL(link).searchParams.get('token');
    if (!token) throw new Error('No token in link');
    return token;
  }

  async function register(email: string) {
    return request(server)
      .post('/api/v1/auth/register')
      .send({ email, password, locale: 'tr', acceptedDocuments });
  }

  async function registerAndVerify(email: string) {
    expect((await register(email)).status).toBe(202);
    const token = tokenFrom(lastMail(email, 'email-verification'));
    expect((await request(server).post('/api/v1/auth/verify-email').send({ token })).status).toBe(
      204,
    );
  }

  async function loginWeb(email: string, pass = password) {
    const response = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password: pass, client: 'web' });
    const setCookie = response.headers['set-cookie'] as unknown as string[] | undefined;
    const cookie = (setCookie ?? []).map((c) => c.split(';')[0]).join('; ');
    return {
      response,
      cookie,
      csrf: (response.body as AuthenticatedLoginResponse).csrfToken ?? '',
    };
  }

  async function loginNative(email: string) {
    const response = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password, client: 'native', deviceName: 'E2E phone' });
    expect(response.status).toBe(200);
    const tokens = (response.body as AuthenticatedLoginResponse).tokens;
    if (!tokens) throw new Error('No native tokens');
    return tokens;
  }

  it('registers without revealing whether the e-mail is taken', async () => {
    const email = newEmail();
    const first = await register(email);
    const second = await register(email.toUpperCase());
    expect(first.status).toBe(202);
    expect(second.status).toBe(202);
    expect(second.body).toEqual(first.body);
    expect(lastMail(email, 'account-exists').locale).toBe('tr');

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user.passwordHash).not.toContain(password);
    const consents = await prisma.consentRecord.count({ where: { userId: user.id } });
    expect(consents).toBe(2);
  });

  it('rejects short and common passwords with stable codes', async () => {
    const short = await request(server)
      .post('/api/v1/auth/register')
      .send({ email: newEmail(), password: 'short', locale: 'en', acceptedDocuments });
    expect(short.status).toBe(400);
    expect(short.body).toEqual({
      code: 'VALIDATION_FAILED',
      fields: { password: 'PASSWORD_TOO_SHORT' },
    });

    const common = await request(server)
      .post('/api/v1/auth/register')
      .send({ email: newEmail(), password: '12345678', locale: 'en', acceptedDocuments });
    expect(common.status).toBe(400);
    expect(common.body).toEqual({
      code: 'VALIDATION_FAILED',
      fields: { password: 'PASSWORD_TOO_COMMON' },
    });
  });

  it('requires accepting the current legal documents', async () => {
    const response = await request(server)
      .post('/api/v1/auth/register')
      .send({ email: newEmail(), password, locale: 'tr' });
    expect(response.status).toBe(400);
  });

  it('verifies the e-mail with a one-time link', async () => {
    const email = newEmail();
    await register(email);
    const { cookie } = await loginWeb(email);
    let session = await request(server).get('/api/v1/auth/session').set('Cookie', cookie);
    expect((session.body as SessionResponse).user.emailVerified).toBe(false);

    const token = tokenFrom(lastMail(email, 'email-verification'));
    expect((await request(server).post('/api/v1/auth/verify-email').send({ token })).status).toBe(
      204,
    );
    const reused = await request(server).post('/api/v1/auth/verify-email').send({ token });
    expect(reused.status).toBe(400);
    expect(reused.body).toEqual({ code: 'TOKEN_INVALID' });

    session = await request(server).get('/api/v1/auth/session').set('Cookie', cookie);
    expect((session.body as SessionResponse).user.emailVerified).toBe(true);
    expect((session.body as SessionResponse).user.consentRequired).toBe(false);
  });

  it('web sessions use HttpOnly cookies and enforce CSRF on state changes', async () => {
    const email = newEmail();
    await registerAndVerify(email);
    const { response, cookie, csrf } = await loginWeb(email);
    expect(response.status).toBe(200);
    expect((response.body as AuthenticatedLoginResponse).tokens).toBeUndefined();
    const setCookie = (response.headers['set-cookie'] as unknown as string[]).join('\n');
    expect(setCookie).toMatch(/__Host-myfiso_session=.*HttpOnly/);
    expect(setCookie).toMatch(/SameSite=Lax/);
    expect(setCookie).toMatch(/Secure/);

    expect((await request(server).get('/api/v1/auth/session')).status).toBe(401);
    const session = await request(server).get('/api/v1/auth/session').set('Cookie', cookie);
    expect(session.status).toBe(200);
    expect((session.body as SessionResponse).csrfToken).toBe(csrf);

    const noCsrf = await request(server).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body).toEqual({ code: 'CSRF_FAILED' });

    const wrongOrigin = await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .set('Origin', 'https://evil.example');
    expect(wrongOrigin.status).toBe(403);

    const logout = await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf)
      .set('Origin', APP_ORIGIN);
    expect(logout.status).toBe(204);
    expect((await request(server).get('/api/v1/auth/session').set('Cookie', cookie)).status).toBe(
      401,
    );
  });

  it('native refresh tokens rotate and reuse revokes the session', async () => {
    const email = newEmail();
    await registerAndVerify(email);
    const first = await loginNative(email);

    const me = await request(server)
      .get('/api/v1/auth/session')
      .set('Authorization', `Bearer ${first.accessToken}`);
    expect(me.status).toBe(200);
    expect((me.body as SessionResponse).csrfToken).toBeUndefined();

    const refreshed = await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken });
    expect(refreshed.status).toBe(200);
    const second = refreshed.body as NativeTokens;
    expect(second.refreshToken).not.toBe(first.refreshToken);

    // The previous access token stops working after rotation.
    expect(
      (
        await request(server)
          .get('/api/v1/auth/session')
          .set('Authorization', `Bearer ${first.accessToken}`)
      ).status,
    ).toBe(401);

    // Replaying the old refresh token is treated as theft: the whole session is revoked.
    const replay = await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken });
    expect(replay.status).toBe(401);
    expect(
      (
        await request(server)
          .get('/api/v1/auth/session')
          .set('Authorization', `Bearer ${second.accessToken}`)
      ).status,
    ).toBe(401);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const event = await prisma.securityEvent.findFirst({
      where: { userId: user.id, type: 'auth.refresh_token_reuse' },
    });
    expect(event?.severity).toBe('critical');
  });

  it('gives the same answer for an unknown e-mail and a wrong password', async () => {
    const email = newEmail();
    await registerAndVerify(email);
    const wrong = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password: 'not the password', client: 'web' });
    const unknown = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: newEmail(), password: 'not the password', client: 'web' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual({ code: 'INVALID_CREDENTIALS' });
    expect(unknown.body).toEqual(wrong.body);
  });

  it('locks the account after 10 failed attempts', async () => {
    const email = newEmail();
    await registerAndVerify(email);
    for (let i = 0; i < 10; i += 1) {
      await request(server)
        .post('/api/v1/auth/login')
        .send({ email, password: `wrong-${String(i)}`, client: 'web' });
    }
    const locked = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password, client: 'web' });
    expect(locked.status).toBe(429);
    expect((locked.body as ApiErrorBody).code).toBe('ACCOUNT_LOCKED');
    expect((locked.body as ApiErrorBody).retryAfterSeconds).toBeGreaterThan(0);
  });

  it('expired sessions are rejected', async () => {
    const email = newEmail();
    await registerAndVerify(email);
    const { cookie } = await loginWeb(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { idleExpiresAt: new Date(Date.now() - 1000) },
    });
    expect((await request(server).get('/api/v1/auth/session').set('Cookie', cookie)).status).toBe(
      401,
    );
  });

  it('password reset changes the password, revokes all sessions and notifies', async () => {
    const email = newEmail();
    await registerAndVerify(email);
    const { cookie } = await loginWeb(email);
    const native = await loginNative(email);

    const unknown = await request(server)
      .post('/api/v1/auth/password/forgot')
      .send({ email: newEmail() });
    const known = await request(server).post('/api/v1/auth/password/forgot').send({ email });
    expect(known.status).toBe(202);
    expect(unknown.body).toEqual(known.body);

    const token = tokenFrom(lastMail(email, 'password-reset'));
    const newPassword = 'yeni parola ve şarkılar';
    const reset = await request(server)
      .post('/api/v1/auth/password/reset')
      .send({ token, newPassword });
    expect(reset.status).toBe(204);

    expect((await request(server).get('/api/v1/auth/session').set('Cookie', cookie)).status).toBe(
      401,
    );
    expect(
      (
        await request(server)
          .get('/api/v1/auth/session')
          .set('Authorization', `Bearer ${native.accessToken}`)
      ).status,
    ).toBe(401);
    expect(lastMail(email, 'password-changed')).toBeDefined();

    expect((await loginWeb(email)).response.status).toBe(401);
    expect((await loginWeb(email, newPassword)).response.status).toBe(200);

    const reused = await request(server)
      .post('/api/v1/auth/password/reset')
      .send({ token, newPassword: 'başka bir parola 123' });
    expect(reused.status).toBe(400);
  });

  it('health endpoints stay public', async () => {
    expect((await request(server).get('/api/v1/health')).status).toBe(200);
  });
});

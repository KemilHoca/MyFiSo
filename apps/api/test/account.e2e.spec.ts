import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  type AccountDeletionResponse,
  type ApiErrorBody,
  type AuthenticatedLoginResponse,
  LEGAL_DOCUMENTS,
  type ProfileResponse,
  type RevokedSessionsResponse,
  type SessionListResponse,
  type SessionResponse,
} from '@myfiso/domain';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountMaintenanceModule } from '../src/account/account-maintenance.module.js';
import { AccountMaintenanceService } from '../src/account/account-maintenance.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';
import type { MailJob } from '../src/mail/mail.types.js';

// Runs against a real PostgreSQL instance (local Docker or the CI service container).
const databaseUrl = process.env['DATABASE_URL'];
const APP_ORIGIN = 'http://localhost:8081';
const DAY = 24 * 3_600_000;
const BROWSER_A = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36';
const BROWSER_B = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Firefox/140.0';

type Server = Parameters<typeof request>[0];

interface WebSession {
  cookie: string;
  csrf: string;
}

describe.skipIf(!databaseUrl)('account: profile, credentials, sessions, deletion (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let maintenance: AccountMaintenanceService;
  const sent: MailJob[] = [];

  beforeAll(async () => {
    process.env['RATE_LIMIT_ENABLED'] = 'false';
    process.env['APP_ORIGIN'] = APP_ORIGIN;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, AccountMaintenanceModule],
    })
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
    maintenance = app.get(AccountMaintenanceService);
  });

  afterAll(async () => {
    await app.close();
    delete process.env['RATE_LIMIT_ENABLED'];
  });

  const password = 'hesap ayarları 2026';
  const acceptedDocuments = {
    terms: LEGAL_DOCUMENTS.terms.version,
    privacy: LEGAL_DOCUMENTS.privacy.version,
  };

  function mailsTo(to: string) {
    return sent.filter((mail) => mail.to === to);
  }

  function notices(to: string): string[] {
    return mailsTo(to)
      .filter((mail) => mail.template === 'security-notice')
      .map((mail) => (mail.params as { kind: string }).kind);
  }

  async function createUser({ verified = true } = {}): Promise<string> {
    const email = `e2e-account-${randomUUID()}@example.test`;
    await request(server)
      .post('/api/v1/auth/register')
      .send({ email, password, locale: 'en', acceptedDocuments })
      .expect(202);
    if (verified) {
      await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
    }
    return email;
  }

  async function login(email: string, userAgent = BROWSER_A, pass = password) {
    return request(server)
      .post('/api/v1/auth/login')
      .set('User-Agent', userAgent)
      .send({ email, password: pass, client: 'web' });
  }

  function webSession(response: request.Response): WebSession {
    const setCookie = (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
    return {
      cookie: setCookie.map((c) => c.split(';')[0]).join('; '),
      csrf: (response.body as AuthenticatedLoginResponse).csrfToken ?? '',
    };
  }

  async function signIn(email: string, userAgent = BROWSER_A): Promise<WebSession> {
    const response = await login(email, userAgent);
    expect(response.status).toBe(200);
    return webSession(response);
  }

  function call(method: 'post' | 'patch' | 'delete', path: string, session: WebSession) {
    const agent = request(server);
    return agent[method](`/api/v1${path}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrf)
      .set('Origin', APP_ORIGIN);
  }

  function get(path: string, session: WebSession) {
    return request(server).get(`/api/v1${path}`).set('Cookie', session.cookie);
  }

  async function me(session: WebSession) {
    return ((await get('/auth/session', session).expect(200)).body as SessionResponse).user;
  }

  async function expireReauth(email: string) {
    await prisma.session.updateMany({
      where: { user: { email } },
      data: { reauthenticatedAt: new Date(Date.now() - 11 * 60_000) },
    });
  }

  function tokenFrom(link: string): string {
    return new URL(link).searchParams.get('token') ?? '';
  }

  it('updates the profile, normalizes usernames and keeps them unique', async () => {
    const unverified = await createUser({ verified: false });
    const blocked = await call('patch', '/account/profile', await signIn(unverified)).send({
      bio: 'x',
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body).toEqual({ code: 'EMAIL_NOT_VERIFIED' });

    const email = await createUser();
    const session = await signIn(email);
    const initial = (await get('/account/profile', session).expect(200)).body as ProfileResponse;
    expect(initial).toEqual({
      username: null,
      displayName: null,
      bio: null,
      socialLinks: [],
      locale: 'en',
    });

    const suffix = randomUUID().slice(0, 8);
    const updated = await call('patch', '/account/profile', session)
      .send({
        username: `Şükrü.${suffix}`,
        displayName: '  Şükrü  ',
        bio: 'Müzik üreticisi',
        socialLinks: ['https://example.com/sukru'],
        locale: 'tr',
      })
      .expect(200);
    expect(updated.body).toEqual({
      username: `sukru.${suffix}`,
      displayName: 'Şükrü',
      bio: 'Müzik üreticisi',
      socialLinks: ['https://example.com/sukru'],
      locale: 'tr',
    });
    const current = await me(session);
    expect(current.username).toBe(`sukru.${suffix}`);
    expect(current.locale).toBe('tr');

    // Partial update: omitted fields stay, empty text clears.
    const cleared = await call('patch', '/account/profile', session).send({ bio: '' }).expect(200);
    expect((cleared.body as ProfileResponse).displayName).toBe('Şükrü');
    expect((cleared.body as ProfileResponse).bio).toBeNull();

    const other = await signIn(await createUser());
    const taken = await call('patch', '/account/profile', other).send({
      username: `SUKRU.${suffix}`,
    });
    expect(taken.status).toBe(400);
    expect((taken.body as ApiErrorBody).fields).toEqual({ username: 'USERNAME_TAKEN' });

    const invalid = await call('patch', '/account/profile', other).send({
      username: 'admin',
      socialLinks: ['javascript:alert(1)'],
    });
    expect((invalid.body as ApiErrorBody).fields).toEqual({
      username: 'USERNAME_RESERVED',
      'socialLinks.0': 'URL_INVALID',
    });

    // Profile text stays out of the audit log.
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const audit = await prisma.auditLog.findMany({
      where: { actorUserId: user.id, action: 'account.profile_updated' },
    });
    expect(JSON.stringify(audit)).not.toContain('Müzik');
  });

  it('changes the e-mail address only after the new address confirms', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const newEmail = `e2e-account-new-${randomUUID()}@example.test`;

    await expireReauth(email);
    const stale = await call('post', '/account/email', session).send({ newEmail });
    expect(stale.body).toEqual({ code: 'REAUTH_REQUIRED' });
    await call('post', '/auth/reauthenticate', session)
      .send({ method: 'password', password })
      .expect(204);

    const same = await call('post', '/account/email', session).send({ newEmail: email });
    expect((same.body as ApiErrorBody).fields).toEqual({ newEmail: 'EMAIL_UNCHANGED' });

    await call('post', '/account/email', session)
      .send({ newEmail: newEmail.toUpperCase() })
      .expect(202);
    expect(notices(email)).toContain('email_change_requested');
    const confirmation = mailsTo(newEmail).find((mail) => mail.template === 'email-change');
    expect(confirmation).toBeDefined();
    const token = tokenFrom((confirmation?.params as { link: string }).link);

    // Nothing changes until the link is opened.
    expect((await me(session)).email).toBe(email);
    await request(server).post('/api/v1/account/email/confirm').send({ token }).expect(204);
    expect((await me(session)).email).toBe(newEmail);
    expect(notices(email)).toContain('email_changed');
    expect((await login(newEmail)).status).toBe(200);
    expect((await login(email)).status).toBe(401);

    const reused = await request(server).post('/api/v1/account/email/confirm').send({ token });
    expect(reused.body).toEqual({ code: 'TOKEN_INVALID' });
  });

  it('answers the same way when the new address belongs to another account', async () => {
    const email = await createUser();
    const existing = await createUser();
    const session = await signIn(email);
    const before = sent.length;
    const response = await call('post', '/account/email', session)
      .send({ newEmail: existing })
      .expect(202);
    expect(response.body).toEqual({ status: 'accepted' });
    expect(sent.slice(before)).toEqual([]);
  });

  it('changes the password with re-authentication and signs out other sessions', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const otherDevice = await signIn(email, BROWSER_B);
    const newPassword = 'yepyeni bir parola 2026';

    await expireReauth(email);
    expect((await call('post', '/account/password', session).send({ newPassword })).body).toEqual({
      code: 'REAUTH_REQUIRED',
    });
    await call('post', '/auth/reauthenticate', session)
      .send({ method: 'password', password })
      .expect(204);

    const common = await call('post', '/account/password', session).send({
      newPassword: 'password123',
    });
    expect((common.body as ApiErrorBody).fields).toEqual({ password: 'PASSWORD_TOO_COMMON' });

    await call('post', '/account/password', session).send({ newPassword }).expect(204);
    expect((await get('/auth/session', otherDevice)).status).toBe(401);
    expect((await me(session)).email).toBe(email);
    expect((await login(email)).status).toBe(401);
    expect((await login(email, BROWSER_A, newPassword)).status).toBe(200);
    expect(notices(email)).toContain('password_changed');
  });

  it('lists and revokes only the caller’s own sessions', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const second = await signIn(email, BROWSER_B);
    const third = await signIn(email, BROWSER_B);

    const list = (await get('/account/sessions', session).expect(200)).body as SessionListResponse;
    expect(list.sessions).toHaveLength(3);
    expect(list.sessions.filter((s) => s.current)).toHaveLength(1);
    expect(JSON.stringify(list)).not.toMatch(/secret|hash|ip/i);
    const secondId = list.sessions.find((s) => !s.current && s.userAgent === BROWSER_B)
      ?.id as string;

    // Another account cannot end these sessions; the answer equals an unknown id.
    const intruder = await signIn(await createUser());
    const foreign = await call('delete', `/account/sessions/${secondId}`, intruder);
    expect(foreign.status).toBe(404);
    expect((await call('delete', `/account/sessions/${randomUUID()}`, intruder)).status).toBe(404);
    expect((await get('/auth/session', second)).status).toBe(200);

    await call('delete', `/account/sessions/${secondId}`, session).expect(204);
    const after = (await get('/account/sessions', session).expect(200)).body as SessionListResponse;
    expect(after.sessions.map((s) => s.id)).not.toContain(secondId);

    const others = await call('post', '/account/sessions/revoke-others', session).expect(200);
    expect((others.body as RevokedSessionsResponse).revoked).toBeGreaterThanOrEqual(1);
    expect((await get('/auth/session', third)).status).toBe(401);
    expect((await get('/auth/session', session)).status).toBe(200);
  });

  it('e-mails a notice for a sign-in from a new device only', async () => {
    const email = await createUser();
    await signIn(email, BROWSER_A);
    expect(notices(email)).not.toContain('new_sign_in');
    await signIn(email, BROWSER_A);
    expect(notices(email)).not.toContain('new_sign_in');
    await signIn(email, BROWSER_B);
    const newSignIns = mailsTo(email).filter(
      (mail) => (mail.params as { kind?: string }).kind === 'new_sign_in',
    );
    expect(newSignIns).toHaveLength(1);
    expect((newSignIns[0]?.params as { detail: string }).detail).toBe('Firefox · macOS');
  });

  it('closes an account temporarily and reopens it on the next sign-in', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const other = await signIn(email, BROWSER_B);
    await call('post', '/account/deactivate', session).expect(204);
    expect((await get('/auth/session', session)).status).toBe(401);
    expect((await get('/auth/session', other)).status).toBe(401);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { email } })).deactivatedAt,
    ).not.toBeNull();
    expect(notices(email)).toContain('account_deactivated');

    await signIn(email);
    expect((await prisma.user.findUniqueOrThrow({ where: { email } })).deactivatedAt).toBeNull();
    expect(notices(email)).toContain('account_reactivated');
  });

  it('protects the Owner account from closing and deletion', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const user = await prisma.user.update({ where: { email }, data: { role: 'owner' } });
    // The guard only needs a confirmed authenticator to let the Owner through.
    await prisma.totpCredential.create({
      data: { userId: user.id, secretEncrypted: 'v1.test', confirmedAt: new Date() },
    });
    try {
      expect((await call('post', '/account/deactivate', session)).body).toEqual({
        code: 'OWNER_ACCOUNT_PROTECTED',
      });
      expect((await call('post', '/account/deletion', session)).body).toEqual({
        code: 'OWNER_ACCOUNT_PROTECTED',
      });
    } finally {
      await prisma.user.update({ where: { email }, data: { role: 'user' } });
    }
  });

  it('schedules deletion for 14 days, allows cancelling, then deletes for good', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const other = await signIn(email, BROWSER_B);

    const requested = await call('post', '/account/deletion', session).expect(200);
    const scheduledFor = Date.parse((requested.body as AccountDeletionResponse).scheduledFor);
    expect(scheduledFor - Date.now()).toBeGreaterThan(13.9 * DAY);
    expect(scheduledFor - Date.now()).toBeLessThanOrEqual(14 * DAY);
    expect(notices(email)).toContain('deletion_requested');
    expect((await get('/auth/session', other)).status).toBe(401);

    // While pending, only the session, sign-out and cancelling answer.
    expect((await me(session)).deletionScheduledFor).not.toBeNull();
    const refused = await get('/account/profile', session);
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({ code: 'ACCOUNT_DELETION_PENDING' });

    await call('post', '/account/deletion/cancel', session).expect(204);
    expect((await me(session)).deletionScheduledFor).toBeNull();
    await get('/account/profile', session).expect(200);
    expect(notices(email)).toContain('deletion_cancelled');

    await call('post', '/account/deletion', session).expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const now = Date.now();
    expect(await maintenance.purgeDeletedAccounts(new Date(now + 13 * DAY))).toBe(0);
    expect(await prisma.user.findUnique({ where: { email } })).not.toBeNull();

    // Other test files may leave due requests behind; only this user matters here.
    await maintenance.purgeDeletedAccounts(new Date(now + 15 * DAY));
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.consentRecord.count({ where: { userId: user.id } })).toBe(0);
    expect((await get('/auth/session', session)).status).toBe(401);
    expect(notices(email)).toContain('account_deleted');
    const audit = await prisma.auditLog.findFirst({
      where: { action: 'account.deleted', targetId: user.id },
    });
    expect(audit?.actorUserId).toBeNull();
  });

  it('removes ended sessions and spent tokens after their retention period', async () => {
    const email = await createUser();
    const session = await signIn(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await call('post', '/auth/logout', session).expect(204);
    const active = await signIn(email);
    await prisma.session.updateMany({
      where: { userId: user.id, revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 31 * DAY) },
    });
    await prisma.emailToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 8 * DAY) },
    });

    const counts = await maintenance.cleanupExpired();
    expect(counts['sessions']).toBeGreaterThanOrEqual(1);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);
    expect(await prisma.emailToken.count({ where: { userId: user.id } })).toBe(0);
    expect((await get('/auth/session', active)).status).toBe(200);
  });
});

import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  type ApiErrorBody,
  type AuthenticatedLoginResponse,
  LEGAL_DOCUMENTS,
  type MfaRequiredLoginResponse,
  type MfaSetupResponse,
  type RecoveryCodesResponse,
  type SessionResponse,
} from '@myfiso/domain';
import { generate } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { OwnerCommandError, OwnerService } from '../src/identity/owner.service.js';
import { MailService } from '../src/mail/mail.service.js';
import type { MailJob } from '../src/mail/mail.types.js';

// Runs against a real PostgreSQL instance (local Docker or the CI service container).
const databaseUrl = process.env['DATABASE_URL'];
const APP_ORIGIN = 'http://localhost:8081';

type Server = Parameters<typeof request>[0];

interface WebSession {
  cookie: string;
  csrf: string;
}

/** TOTP code for the 30-second step `offset` steps away from now. */
function totp(secret: string, offset = 0): Promise<string> {
  return generate({ secret, epoch: Math.floor(Date.now() / 1000) + offset * 30 });
}

describe.skipIf(!databaseUrl)('two-factor authentication and Owner (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let owners: OwnerService;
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
    owners = app.get(OwnerService);
  });

  afterAll(async () => {
    await app.close();
    delete process.env['RATE_LIMIT_ENABLED'];
  });

  const password = 'iki adımlı doğrulama 2026';
  const acceptedDocuments = {
    terms: LEGAL_DOCUMENTS.terms.version,
    privacy: LEGAL_DOCUMENTS.privacy.version,
  };

  function notices(to: string): string[] {
    return sent
      .filter((mail) => mail.to === to && mail.template === 'security-notice')
      .map((mail) => (mail.params as { kind: string }).kind);
  }

  async function createVerifiedUser(): Promise<string> {
    const email = `e2e-2fa-${randomUUID()}@example.test`;
    await request(server)
      .post('/api/v1/auth/register')
      .send({ email, password, locale: 'en', acceptedDocuments })
      .expect(202);
    await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
    return email;
  }

  async function loginWeb(email: string) {
    return request(server).post('/api/v1/auth/login').send({ email, password, client: 'web' });
  }

  function webSession(response: request.Response): WebSession {
    const setCookie = (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
    return {
      cookie: setCookie.map((c) => c.split(';')[0]).join('; '),
      csrf: (response.body as AuthenticatedLoginResponse).csrfToken ?? '',
    };
  }

  function post(path: string, session: WebSession) {
    return request(server)
      .post(`/api/v1${path}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrf)
      .set('Origin', APP_ORIGIN);
  }

  async function me(session: WebSession) {
    const response = await request(server)
      .get('/api/v1/auth/session')
      .set('Cookie', session.cookie);
    return (response.body as SessionResponse).user;
  }

  /** Signs in (password only) and enables 2FA. Uses the current TOTP step. */
  async function enableMfa(email: string) {
    const session = webSession(await loginWeb(email));
    const setup = await post('/auth/2fa/setup', session).expect(200);
    const { secret, otpauthUri } = setup.body as MfaSetupResponse;
    expect(otpauthUri).toMatch(/^otpauth:\/\/totp\/MyFiSo:/);
    const confirm = await post('/auth/2fa/confirm', session)
      .send({ code: await totp(secret) })
      .expect(200);
    return {
      session,
      secret,
      recoveryCodes: (confirm.body as RecoveryCodesResponse).recoveryCodes,
    };
  }

  it('enables 2FA, stores the secret encrypted and returns 10 recovery codes', async () => {
    const email = await createVerifiedUser();
    const { session, secret, recoveryCodes } = await enableMfa(email);

    expect(recoveryCodes).toHaveLength(10);
    expect(recoveryCodes[0]).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);
    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      include: { totp: true, recoveryCodes: true },
    });
    expect(user.totp?.secretEncrypted).toMatch(/^v1\./);
    expect(user.totp?.secretEncrypted).not.toContain(secret);
    expect(user.recoveryCodes.every((c) => c.codeHash.startsWith('$argon2id$'))).toBe(true);

    const current = await me(session);
    expect(current.mfaEnabled).toBe(true);
    expect(current.recoveryCodesRemaining).toBe(10);
    expect(notices(email)).toContain('mfa_enabled');

    // A second setup is refused while 2FA is on.
    const again = await post('/auth/2fa/setup', session);
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ code: 'MFA_ALREADY_ENABLED' });
  });

  it('asks for the second factor before creating a session and rejects replayed codes', async () => {
    const email = await createVerifiedUser();
    const { secret } = await enableMfa(email);

    const first = await loginWeb(email);
    expect(first.status).toBe(200);
    expect(first.headers['set-cookie']).toBeUndefined();
    const challenge = first.body as MfaRequiredLoginResponse;
    expect(challenge.status).toBe('mfa_required');

    const wrong = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: challenge.challengeToken, method: 'totp', code: '000000' });
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual({ code: 'MFA_CODE_INVALID' });

    const code = await totp(secret, 1);
    const ok = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: challenge.challengeToken, method: 'totp', code });
    expect(ok.status).toBe(200);
    expect((ok.body as AuthenticatedLoginResponse).status).toBe('authenticated');
    expect((await me(webSession(ok))).email).toBe(email);

    // The challenge is single use, and the same code cannot be used again.
    const reusedChallenge = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: challenge.challengeToken, method: 'totp', code });
    expect(reusedChallenge.status).toBe(401);
    const second = (await loginWeb(email)).body as MfaRequiredLoginResponse;
    const replay = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: second.challengeToken, method: 'totp', code });
    expect(replay.status).toBe(401);
    expect(replay.body).toEqual({ code: 'MFA_CODE_INVALID' });
  });

  it('accepts each recovery code once and notifies the user', async () => {
    const email = await createVerifiedUser();
    const { recoveryCodes } = await enableMfa(email);
    const code = (recoveryCodes[3] ?? '').toLowerCase().replace('-', ' ');

    const challenge = ((await loginWeb(email)).body as MfaRequiredLoginResponse).challengeToken;
    const ok = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: challenge, method: 'recovery_code', code });
    expect(ok.status).toBe(200);
    expect((await me(webSession(ok))).recoveryCodesRemaining).toBe(9);
    expect(notices(email)).toContain('recovery_code_used');

    const next = ((await loginWeb(email)).body as MfaRequiredLoginResponse).challengeToken;
    const reused = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: next, method: 'recovery_code', code });
    expect(reused.status).toBe(401);
  });

  it('closes a challenge after 5 wrong codes', async () => {
    const email = await createVerifiedUser();
    const { secret } = await enableMfa(email);
    const challenge = ((await loginWeb(email)).body as MfaRequiredLoginResponse).challengeToken;
    for (let i = 0; i < 5; i += 1) {
      await request(server)
        .post('/api/v1/auth/login/mfa')
        .send({ challengeToken: challenge, method: 'totp', code: '000000' })
        .expect(401);
    }
    const late = await request(server)
      .post('/api/v1/auth/login/mfa')
      .send({ challengeToken: challenge, method: 'totp', code: await totp(secret, 1) });
    expect(late.status).toBe(401);
    expect(late.body).toEqual({ code: 'TOKEN_INVALID' });
  });

  it('requires recent re-authentication for critical 2FA changes', async () => {
    const email = await createVerifiedUser();
    const session = webSession(await loginWeb(email));
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const expireReauth = () =>
      prisma.session.updateMany({
        where: { userId: user.id },
        data: { reauthenticatedAt: new Date(Date.now() - 11 * 60_000) },
      });

    await expireReauth();
    const setup = await post('/auth/2fa/setup', session);
    expect(setup.status).toBe(403);
    expect(setup.body).toEqual({ code: 'REAUTH_REQUIRED' });

    const wrong = await post('/auth/reauthenticate', session).send({
      method: 'password',
      password: 'not my password',
    });
    expect(wrong.status).toBe(401);
    await post('/auth/reauthenticate', session).send({ method: 'password', password }).expect(204);
    const { secret } = (await post('/auth/2fa/setup', session).expect(200))
      .body as MfaSetupResponse;
    await post('/auth/2fa/confirm', session)
      .send({ code: await totp(secret) })
      .expect(200);

    await expireReauth();
    expect((await post('/auth/2fa/disable', session)).body).toEqual({ code: 'REAUTH_REQUIRED' });
    expect((await post('/auth/2fa/recovery-codes', session)).status).toBe(403);

    // With 2FA on, a TOTP code also counts as re-authentication.
    await post('/auth/reauthenticate', session)
      .send({ method: 'totp', code: await totp(secret, 1) })
      .expect(204);
    const regenerated = await post('/auth/2fa/recovery-codes', session).expect(200);
    expect((regenerated.body as RecoveryCodesResponse).recoveryCodes).toHaveLength(10);
    await post('/auth/2fa/disable', session).expect(204);
    expect((await me(session)).mfaEnabled).toBe(false);
    expect(notices(email)).toEqual(
      expect.arrayContaining(['mfa_enabled', 'recovery_codes_regenerated', 'mfa_disabled']),
    );
    expect(((await loginWeb(email)).body as AuthenticatedLoginResponse).status).toBe(
      'authenticated',
    );
  });

  describe('Owner bootstrap and recovery (ADR-0014)', () => {
    it('promotes one verified account, enforces 2FA and lets the CLI reset it', async (ctx) => {
      // Test owners from earlier local runs are demoted; a real local Owner skips the test.
      await prisma.user.updateMany({
        where: { role: 'owner', email: { endsWith: '@example.test' } },
        data: { role: 'user' },
      });
      if ((await prisma.user.count({ where: { role: 'owner' } })) > 0) ctx.skip();

      const email = await createVerifiedUser();
      const other = await createVerifiedUser();
      const session = webSession(await loginWeb(email));
      const otherSession = webSession(await loginWeb(other));
      const secondDevice = webSession(await loginWeb(email));

      const { code } = await owners.issueBootstrapCode(email);
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);

      // The code is bound to the e-mail address it was issued for.
      const stolen = await post('/auth/owner/claim', otherSession).send({ code });
      expect(stolen.status).toBe(400);
      expect(stolen.body).toEqual({ code: 'TOKEN_INVALID' });

      await post('/auth/owner/claim', session).send({ code: code.toLowerCase() }).expect(204);
      const owner = await me(session);
      expect(owner.role).toBe('owner');
      expect(owner.mfaSetupRequired).toBe(true);
      expect(notices(email)).toContain('owner_role_granted');
      // Other sessions were signed out; this one now has the Owner limits.
      expect(
        (await request(server).get('/api/v1/auth/session').set('Cookie', secondDevice.cookie))
          .status,
      ).toBe(401);
      const stored = await prisma.session.findFirstOrThrow({
        where: { user: { email }, revokedAt: null },
      });
      expect(stored.absoluteExpiresAt.getTime() - stored.createdAt.getTime()).toBeLessThanOrEqual(
        7 * 24 * 3_600_000,
      );

      // Without 2FA the Owner can only reach the setup routes.
      const blocked = await post('/auth/2fa/recovery-codes', session);
      expect(blocked.status).toBe(403);
      expect((blocked.body as ApiErrorBody).code).toBe('MFA_SETUP_REQUIRED');
      await expect(owners.issueBootstrapCode(other)).rejects.toBeInstanceOf(OwnerCommandError);
      await post('/auth/owner/claim', otherSession).send({ code }).expect(400);

      const { secret } = (await post('/auth/2fa/setup', session).expect(200))
        .body as MfaSetupResponse;
      await post('/auth/2fa/confirm', session)
        .send({ code: await totp(secret) })
        .expect(200);
      expect((await me(session)).mfaSetupRequired).toBe(false);
      await post('/auth/2fa/recovery-codes', session).expect(200);
      const disable = await post('/auth/2fa/disable', session);
      expect(disable.status).toBe(403);
      expect(disable.body).toEqual({ code: 'MFA_REQUIRED_FOR_ROLE' });

      // Server CLI reset: 2FA removed, every session signed out, Owner notified.
      const reset = await owners.resetOwnerMfa();
      expect(reset.email).toBe(email);
      expect(reset.revokedSessions).toBeGreaterThanOrEqual(1);
      expect(
        (await request(server).get('/api/v1/auth/session').set('Cookie', session.cookie)).status,
      ).toBe(401);
      expect(notices(email)).toContain('mfa_reset_by_operator');
      const event = await prisma.securityEvent.findFirst({
        where: { userId: owner.id, type: 'owner.mfa_reset_by_operator' },
      });
      expect(event?.severity).toBe('critical');

      // Password still works; the Owner must set up 2FA again.
      const relogin = webSession(await loginWeb(email));
      expect((await me(relogin)).mfaSetupRequired).toBe(true);

      await prisma.user.update({ where: { email }, data: { role: 'user' } });
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  emailSchema,
  loginMfaRequestSchema,
  loginRequestSchema,
  opaqueTokenSchema,
  ownerClaimRequestSchema,
  passwordSchema,
  reauthenticateRequestSchema,
  recoveryCodeSchema,
  registerRequestSchema,
  totpCodeSchema,
} from './auth.js';
import { LEGAL_DOCUMENTS } from './legal.js';

const acceptedDocuments = {
  terms: LEGAL_DOCUMENTS.terms.version,
  privacy: LEGAL_DOCUMENTS.privacy.version,
};

describe('emailSchema', () => {
  it('trims and lowercases', () => {
    expect(emailSchema.parse('  Person@Example.COM ')).toBe('person@example.com');
  });

  it('rejects invalid addresses', () => {
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
    expect(emailSchema.safeParse(`${'a'.repeat(250)}@x.io`).success).toBe(false);
  });
});

describe('passwordSchema', () => {
  it('accepts 8 characters without composition rules', () => {
    expect(passwordSchema.safeParse('abcdefgh').success).toBe(true);
  });

  it('rejects 7 characters with a stable code', () => {
    const result = passwordSchema.safeParse('abcdefg');
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('PASSWORD_TOO_SHORT');
  });

  it('counts Unicode code points, not UTF-16 units', () => {
    expect(passwordSchema.safeParse('şğüöçıİ').success).toBe(false);
    expect(passwordSchema.safeParse('şğüöçıİ1').success).toBe(true);
    expect(passwordSchema.safeParse('🎵'.repeat(8)).success).toBe(true);
  });

  it('rejects more than 128 characters', () => {
    const result = passwordSchema.safeParse('a'.repeat(129));
    expect(result.error?.issues[0]?.message).toBe('PASSWORD_TOO_LONG');
  });
});

describe('registerRequestSchema', () => {
  it('requires the current legal document versions', () => {
    const base = { email: 'a@example.com', password: 'long-enough', locale: 'tr' };
    expect(registerRequestSchema.safeParse({ ...base, acceptedDocuments }).success).toBe(true);
    expect(
      registerRequestSchema.safeParse({
        ...base,
        acceptedDocuments: { ...acceptedDocuments, terms: 'old-version' },
      }).success,
    ).toBe(false);
    expect(registerRequestSchema.safeParse(base).success).toBe(false);
  });
});

describe('loginRequestSchema', () => {
  it('requires a client kind', () => {
    expect(
      loginRequestSchema.safeParse({ email: 'a@example.com', password: 'x', client: 'web' })
        .success,
    ).toBe(true);
    expect(loginRequestSchema.safeParse({ email: 'a@example.com', password: 'x' }).success).toBe(
      false,
    );
  });
});

describe('2FA codes', () => {
  it('accepts six-digit TOTP codes with the spaces apps display', () => {
    expect(totpCodeSchema.parse('123 456')).toBe('123456');
    expect(totpCodeSchema.safeParse('12345').success).toBe(false);
    expect(totpCodeSchema.safeParse('12345a').success).toBe(false);
  });

  it('normalizes recovery codes and rejects ambiguous letters', () => {
    expect(recoveryCodeSchema.parse('ab3de-fg7hj')).toBe('AB3DEFG7HJ');
    expect(recoveryCodeSchema.safeParse('ABCDE-FGHIL').success).toBe(false);
    expect(recoveryCodeSchema.safeParse('ABCDE').success).toBe(false);
  });

  it('selects the code format by method', () => {
    const challengeToken = 'a'.repeat(40);
    expect(
      loginMfaRequestSchema.safeParse({ challengeToken, method: 'totp', code: '123456' }).success,
    ).toBe(true);
    expect(
      loginMfaRequestSchema.safeParse({ challengeToken, method: 'totp', code: 'ABCDE-FGHJK' })
        .success,
    ).toBe(false);
    expect(
      loginMfaRequestSchema.safeParse({
        challengeToken,
        method: 'recovery_code',
        code: 'ABCDE-FGHJK',
      }).success,
    ).toBe(true);
    expect(reauthenticateRequestSchema.safeParse({ method: 'password' }).success).toBe(false);
    expect(reauthenticateRequestSchema.safeParse({ method: 'totp', code: '000000' }).success).toBe(
      true,
    );
  });

  it('normalizes Owner bootstrap codes', () => {
    expect(ownerClaimRequestSchema.parse({ code: 'abcd-efgh-jkmn' }).code).toBe('ABCDEFGHJKMN');
    expect(ownerClaimRequestSchema.safeParse({ code: 'ABCD-EFGH' }).success).toBe(false);
  });
});

describe('opaqueTokenSchema', () => {
  it('accepts URL-safe tokens and rejects other characters', () => {
    expect(opaqueTokenSchema.safeParse('abcDEF123_-.abcDEF123_-').success).toBe(true);
    expect(opaqueTokenSchema.safeParse('short').success).toBe(false);
    expect(opaqueTokenSchema.safeParse('a'.repeat(30) + '<script>').success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  emailSchema,
  loginRequestSchema,
  opaqueTokenSchema,
  passwordSchema,
  registerRequestSchema,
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

describe('opaqueTokenSchema', () => {
  it('accepts URL-safe tokens and rejects other characters', () => {
    expect(opaqueTokenSchema.safeParse('abcDEF123_-.abcDEF123_-').success).toBe(true);
    expect(opaqueTokenSchema.safeParse('short').success).toBe(false);
    expect(opaqueTokenSchema.safeParse('a'.repeat(30) + '<script>').success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes with Argon2id and verifies', async () => {
    const hashed = await service.hash('correct horse battery');
    expect(hashed).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await service.verify(hashed, 'correct horse battery')).toBe(true);
    expect(await service.verify(hashed, 'wrong password')).toBe(false);
  });

  it('returns false for malformed hashes instead of throwing', async () => {
    expect(await service.verify('not-a-hash', 'anything')).toBe(false);
  });

  it('rejects common passwords case-insensitively', () => {
    expect(service.isCommon('password')).toBe(true);
    expect(service.isCommon('PASSWORD')).toBe(true);
    expect(service.isCommon('12345678')).toBe(true);
    expect(service.isCommon('müzik-kütüphanem-2026')).toBe(false);
  });

  it('dummy verification always fails', async () => {
    expect(await service.verifyDummy('anything')).toBe(false);
  });
});

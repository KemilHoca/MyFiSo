import { describe, expect, it } from 'vitest';
import {
  formatSessionToken,
  hashesEqual,
  parseSessionToken,
  randomSecret,
  sha256,
} from './crypto.util.js';

describe('crypto utilities', () => {
  it('creates distinct 256-bit URL-safe secrets', () => {
    const a = randomSecret();
    const b = randomSecret();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('hashes deterministically and compares in constant time', () => {
    expect(sha256('x')).toBe(sha256('x'));
    expect(hashesEqual(sha256('x'), sha256('x'))).toBe(true);
    expect(hashesEqual(sha256('x'), sha256('y'))).toBe(false);
    expect(hashesEqual('short', 'longer-value')).toBe(false);
  });

  it('round-trips session tokens and rejects malformed ones', () => {
    const id = '0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
    const secret = randomSecret();
    expect(parseSessionToken(formatSessionToken(id, secret))).toEqual({ id, secret });
    expect(parseSessionToken('no-dot')).toBeNull();
    expect(parseSessionToken(`not-a-uuid.${secret}`)).toBeNull();
    expect(parseSessionToken(`${id}.short`)).toBeNull();
  });
});

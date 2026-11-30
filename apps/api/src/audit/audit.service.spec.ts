import { describe, expect, it } from 'vitest';
import { normalizeIp } from './audit.service.js';

describe('normalizeIp', () => {
  it('keeps valid IPv4 and IPv6 addresses', () => {
    expect(normalizeIp('203.0.113.7')).toBe('203.0.113.7');
    expect(normalizeIp('2001:db8::1')).toBe('2001:db8::1');
  });

  it('unwraps IPv4-mapped IPv6 addresses', () => {
    expect(normalizeIp('::ffff:198.51.100.4')).toBe('198.51.100.4');
  });

  it('drops empty or invalid values', () => {
    expect(normalizeIp(undefined)).toBeNull();
    expect(normalizeIp('')).toBeNull();
    expect(normalizeIp('not-an-ip')).toBeNull();
    expect(normalizeIp('203.0.113.7, 10.0.0.1')).toBeNull();
  });
});

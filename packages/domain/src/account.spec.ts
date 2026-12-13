import { describe, expect, it } from 'vitest';
import {
  describeDevice,
  normalizeUsername,
  socialLinkSchema,
  updateProfileRequestSchema,
  usernameSchema,
} from './account.js';

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe('usernameSchema', () => {
  it('folds Turkish letters, lowercases and strips a leading @', () => {
    expect(normalizeUsername('  @Şükrü.Çağ ')).toBe('sukru.cag');
    expect(usernameSchema.parse('IŞIK_ĞÖ')).toBe('isik_go');
    expect(usernameSchema.parse('İpek99')).toBe('ipek99');
  });

  it('accepts 3–30 characters from a-z 0-9 _ .', () => {
    expect(usernameSchema.parse('abc')).toBe('abc');
    expect(usernameSchema.parse('a'.repeat(30))).toBe('a'.repeat(30));
    expect(usernameSchema.parse('dj_k.mil')).toBe('dj_k.mil');
  });

  it.each(['ab', 'a'.repeat(31), '.abc', 'abc.', '_abc', 'a..b', 'a b', 'ab-c', 'müzik♪'])(
    'rejects %j as USERNAME_INVALID',
    (value) => {
      expect(firstMessage(usernameSchema.safeParse(value))).toBe('USERNAME_INVALID');
    },
  );

  it('rejects reserved names, also with separators', () => {
    expect(firstMessage(usernameSchema.safeParse('Admin'))).toBe('USERNAME_RESERVED');
    expect(firstMessage(usernameSchema.safeParse('my.fiso'))).toBe('USERNAME_RESERVED');
  });
});

describe('socialLinkSchema', () => {
  it('accepts http and https links', () => {
    expect(socialLinkSchema.parse(' https://example.com/me ')).toBe('https://example.com/me');
    expect(socialLinkSchema.parse('http://example.org')).toBe('http://example.org');
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'https://localhost'])(
    'rejects %j',
    (value) => {
      expect(firstMessage(socialLinkSchema.safeParse(value))).toBe('URL_INVALID');
    },
  );
});

describe('describeDevice', () => {
  it('prefers the device name, otherwise guesses browser and system', () => {
    expect(describeDevice('Pixel 9', 'okhttp/4.12')).toBe('Pixel 9');
    expect(
      describeDevice(
        null,
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
      ),
    ).toBe('Chrome · Windows');
    expect(
      describeDevice(
        null,
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0',
      ),
    ).toBe('Edge · Windows');
    expect(
      describeDevice(
        null,
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari · iOS');
    expect(describeDevice(null, null)).toBe('?');
  });
});

describe('updateProfileRequestSchema', () => {
  it('treats empty text as clearing the field and keeps omitted fields out', () => {
    expect(updateProfileRequestSchema.parse({ displayName: '  ', bio: ' Merhaba ' })).toEqual({
      displayName: null,
      bio: 'Merhaba',
    });
  });

  it('limits bio length in characters and the number of links', () => {
    expect(updateProfileRequestSchema.safeParse({ bio: 'ş'.repeat(300) }).success).toBe(true);
    expect(firstMessage(updateProfileRequestSchema.safeParse({ bio: 'ş'.repeat(301) }))).toBe(
      'TEXT_TOO_LONG',
    );
    const links = Array.from({ length: 6 }, (_, i) => `https://example.com/${String(i)}`);
    expect(updateProfileRequestSchema.safeParse({ socialLinks: links }).success).toBe(false);
  });
});

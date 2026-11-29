import { describe, expect, it } from 'vitest';
import { resolveLanguage } from './resolve-language';

describe('resolveLanguage', () => {
  it('uses the first supported device language', () => {
    expect(resolveLanguage(['en-GB', 'tr-TR'])).toBe('en');
    expect(resolveLanguage(['tr-TR', 'en-US'])).toBe('tr');
  });

  it('skips unsupported languages', () => {
    expect(resolveLanguage(['de-DE', 'en-US'])).toBe('en');
  });

  it('falls back to Turkish when no device language is supported', () => {
    expect(resolveLanguage(['de-DE', 'fr-FR'])).toBe('tr');
    expect(resolveLanguage([])).toBe('tr');
  });

  it('accepts underscores and mixed case', () => {
    expect(resolveLanguage(['EN_us'])).toBe('en');
  });
});

import { describe, expect, it } from 'vitest';

import en from './locales/en.json';
import tr from './locales/tr.json';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('locales', () => {
  it('Turkish and English define the same keys', () => {
    expect(keys(en).sort()).toEqual(keys(tr).sort());
  });
});

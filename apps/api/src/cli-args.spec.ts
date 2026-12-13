import { describe, expect, it } from 'vitest';
import { parseCliArgs } from './cli-args.js';

describe('parseCliArgs', () => {
  it('parses the bootstrap command', () => {
    expect(parseCliArgs(['owner:bootstrap-code', '--email', 'owner@example.test'])).toEqual({
      name: 'owner:bootstrap-code',
      email: 'owner@example.test',
    });
    expect(parseCliArgs(['owner:bootstrap-code'])).toMatchObject({ name: 'help', error: /email/ });
  });

  it('requires --confirm for the 2FA reset', () => {
    expect(parseCliArgs(['owner:reset-2fa', '--confirm'])).toEqual({ name: 'owner:reset-2fa' });
    expect(parseCliArgs(['owner:reset-2fa'])).toMatchObject({ name: 'help', error: /--confirm/ });
  });

  it('falls back to help', () => {
    expect(parseCliArgs([])).toEqual({ name: 'help' });
    expect(parseCliArgs(['drop-database'])).toMatchObject({ name: 'help', error: /Unknown/ });
  });
});

import { describe, expect, it } from 'vitest';
import { lifetimesFor, lockoutDurationMs } from './session.policy.js';

const MINUTE = 60_000;

describe('session policy', () => {
  it('gives privileged roles shorter sessions', () => {
    expect(lifetimesFor('user').idleMs).toBeGreaterThan(lifetimesFor('owner').idleMs);
    expect(lifetimesFor('admin')).toEqual(lifetimesFor('owner'));
  });

  it('locks from the 10th failure with doubling durations capped at 24 hours', () => {
    expect(lockoutDurationMs(9)).toBe(0);
    expect(lockoutDurationMs(10)).toBe(15 * MINUTE);
    expect(lockoutDurationMs(11)).toBe(30 * MINUTE);
    expect(lockoutDurationMs(100)).toBe(24 * 60 * MINUTE);
  });
});

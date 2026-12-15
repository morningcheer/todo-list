import { describe, expect, it } from 'vitest';
import { fixedClock, systemClock, toDateKey } from '../../src/game/clock';

describe('clock', () => {
  it('formats a local calendar date as YYYY-MM-DD, zero-padded', () => {
    expect(toDateKey(new Date(2026, 11, 10))).toBe('2026-12-10');
    expect(toDateKey(new Date(2026, 0, 1))).toBe('2026-01-01');
  });

  it('uses the local calendar, not UTC — seasons follow the user, not the server', () => {
    // 00:30 local on a UTC day that is still the previous date somewhere else.
    const key = toDateKey(new Date(2026, 11, 10, 0, 30));
    expect(key.slice(8, 10)).toBe('10');
  });

  it('gives tests a clock that does not move', () => {
    const clock = fixedClock('2026-03-21', 1234);
    expect(clock.today()).toBe('2026-03-21');
    expect(clock.now()).toBe(1234);
    expect(clock.today()).toBe('2026-03-21');
  });

  it('exposes a system clock with the same shape', () => {
    expect(systemClock.today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

import { describe, expect, it } from 'vitest';

import { FakeClock } from './fake.clock.js';

describe('FakeClock', () => {
  it('stands still until advanced', () => {
    const clock = new FakeClock(new Date('2026-12-07T12:00:00.000Z'));
    expect(clock.now().toISOString()).toBe('2026-12-07T12:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-12-07T12:00:00.000Z');
  });

  it('advances by milliseconds and jumps to a date', () => {
    const clock = new FakeClock(new Date('2026-12-07T12:00:00.000Z'));
    clock.advance(5 * 60_000);
    expect(clock.now().toISOString()).toBe('2026-12-07T12:05:00.000Z');
    clock.set(new Date('2027-01-01T00:00:00.000Z'));
    expect(clock.now().toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('returns a copy, so callers cannot mutate the clock', () => {
    const clock = new FakeClock(new Date('2026-12-07T12:00:00.000Z'));
    clock.now().setFullYear(1999);
    expect(clock.now().getUTCFullYear()).toBe(2026);
  });
});

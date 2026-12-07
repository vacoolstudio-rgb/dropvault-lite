import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  isServerTimeSynced,
  resetServerClockForTests,
  serverNow,
  syncServerTime,
} from './server-clock.js';

describe('server clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T10:00:00.000Z'));
    resetServerClockForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('follows the server, not the browser', () => {
    expect(isServerTimeSynced()).toBe(false);
    syncServerTime('2026-12-07T12:00:30.400Z');
    expect(isServerTimeSynced()).toBe(true);
    expect(new Date(serverNow()).toISOString()).toBe('2026-12-07T12:00:30.000Z');
    vi.advanceTimersByTime(90_000);
    expect(new Date(serverNow()).toISOString()).toBe('2026-12-07T12:02:00.000Z');
  });

  it('ignores missing or malformed headers', () => {
    syncServerTime(undefined);
    syncServerTime('not a date');
    expect(isServerTimeSynced()).toBe(false);
    expect(new Date(serverNow()).toISOString()).toBe('2026-12-07T10:00:00.000Z');
  });
});

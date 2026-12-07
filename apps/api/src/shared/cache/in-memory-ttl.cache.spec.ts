import { describe, expect, it } from 'vitest';

import { FakeClock } from '../clock/fake.clock.js';

import { InMemoryTtlCache } from './in-memory-ttl.cache.js';

describe('InMemoryTtlCache', () => {
  it('expires entries by the clock, not by wall time', () => {
    const clock = new FakeClock(new Date('2026-12-07T10:00:00.000Z'));
    const cache = new InMemoryTtlCache<string, number>(clock, { ttlMs: 30_000, maxEntries: 10 });
    cache.set('a', 1);
    clock.advance(29_999);
    expect(cache.get('a')).toBe(1);
    clock.advance(1);
    expect(cache.get('a')).toBeUndefined();
  });

  it('evicts the oldest entry at the size limit and forgets on delete', () => {
    const clock = new FakeClock(new Date('2026-12-07T10:00:00.000Z'));
    const cache = new InMemoryTtlCache<string, number>(clock, { ttlMs: 60_000, maxEntries: 2 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    cache.delete('b');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
  });
});

import { describe, expect, it } from 'vitest';

import { cacheClassFor } from './cache-policy.js';

describe('cache policy', () => {
  it('classifies routes by what a client may keep', () => {
    expect(cacheClassFor('GET', '/api/games')).toBe('public-short');
    expect(cacheClassFor('GET', '/api/offers')).toBe('validate');
    expect(cacheClassFor('GET', '/api/offers/:id')).toBe('validate');
    expect(cacheClassFor('GET', '/api/me/purchases')).toBe('no-store');
    expect(cacheClassFor('GET', '/api/payments/:id')).toBe('no-store');
    expect(cacheClassFor('POST', '/api/offers')).toBe('no-store');
    expect(cacheClassFor('GET', undefined)).toBe('no-store');
  });
});

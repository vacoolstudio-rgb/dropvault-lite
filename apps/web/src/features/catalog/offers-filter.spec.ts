import { describe, expect, it } from 'vitest';

import {
  DEFAULT_FILTERS,
  parseOfferFilters,
  serializeOfferFilters,
  toOfferQueryArgs,
} from './offers-filter.js';

describe('offer filters codec', () => {
  it('round-trips through the URL and drops defaults', () => {
    const filters = {
      ...DEFAULT_FILTERS,
      q: 'coin',
      category: 'skin' as const,
      live: true,
      page: 3,
      opensFrom: '2026-12-07',
    };
    const params = serializeOfferFilters(filters);
    expect(params.toString()).toBe('q=coin&category=skin&opensFrom=2026-12-07&live=true&page=3');
    expect(parseOfferFilters(params)).toEqual(filters);
    expect(serializeOfferFilters(DEFAULT_FILTERS).toString()).toBe('');
  });

  it('ignores garbage in the URL', () => {
    const parsed = parseOfferFilters(
      new URLSearchParams('category=hat&page=-2&opensTo=yesterday&live=yes'),
    );
    expect(parsed).toEqual(DEFAULT_FILTERS);
  });

  it('maps to API arguments with whole-day bounds', () => {
    expect(
      toOfferQueryArgs(
        { ...DEFAULT_FILTERS, q: ' coin ', opensFrom: '2026-12-07', opensTo: '2026-12-08' },
        12,
      ),
    ).toEqual({
      q: 'coin',
      opensFrom: '2026-12-07T00:00:00.000Z',
      opensTo: '2026-12-08T23:59:59.999Z',
      page: 1,
      pageSize: 12,
    });
  });
});

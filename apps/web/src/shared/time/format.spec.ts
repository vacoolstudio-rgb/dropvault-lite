import { describe, expect, it } from 'vitest';

import { formatDateTime, formatDuration, formatMoney } from './format.js';

describe('format', () => {
  it('formats minor units by currency', () => {
    expect(formatMoney(1250, 'USD')).toBe('$12.50');
    expect(formatMoney(199, 'EUR')).toBe('€1.99');
    expect(formatMoney(500, 'JPY')).toBe('¥500');
  });

  it('formats durations without going negative', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(-5000)).toBe('00:00');
    expect(formatDuration(65_000)).toBe('01:05');
    expect(formatDuration(3_723_000)).toBe('01:02:03');
    expect(formatDuration(90_061_000)).toBe('1d 01:01:01');
  });

  it('formats date-times in the device zone with en-US style', () => {
    expect(formatDateTime('2026-12-07T21:05:00.000Z')).toMatch(
      /^[A-Z][a-z]{2} \d{1,2}, 2026, \d{1,2}:\d{2} [AP]M$/,
    );
  });
});

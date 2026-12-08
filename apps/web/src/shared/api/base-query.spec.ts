import { describe, expect, it } from 'vitest';

import { toRequestFailure } from './api-error.js';
import { httpStatusOf, isGet, isRetryable, shouldSyncClock } from './base-query.js';

const headers = (values: Record<string, string>): { get(name: string): string | null } => ({
  get: (name) => values[name.toLowerCase()] ?? null,
});

describe('base query policies', () => {
  it('retries only transport failures and gateway errors, seen through PARSING_ERROR', () => {
    expect(isRetryable({ status: 'FETCH_ERROR', error: 'x' })).toBe(true);
    expect(isRetryable({ status: 'TIMEOUT_ERROR', error: 'x' })).toBe(true);
    expect(isRetryable({ status: 503, data: {} })).toBe(true);
    expect(
      isRetryable({ status: 'PARSING_ERROR', originalStatus: 502, data: '<html>', error: 'x' }),
    ).toBe(true);
    expect(
      isRetryable({ status: 'PARSING_ERROR', originalStatus: 200, data: 'oops', error: 'x' }),
    ).toBe(false);
    expect(isRetryable({ status: 409, data: {} })).toBe(false);
    expect(isRetryable({ status: 500, data: {} })).toBe(false);
    expect(httpStatusOf({ status: 'PARSING_ERROR', originalStatus: 504 })).toBe(504);
    expect(httpStatusOf({ status: 'FETCH_ERROR' })).toBeUndefined();
  });

  it('treats only GET as retryable by method', () => {
    expect(isGet('offers')).toBe(true);
    expect(isGet({ url: 'offers' })).toBe(true);
    expect(isGet({ url: 'reservations', method: 'POST' })).toBe(false);
    expect(isGet({ url: 'x', method: 'get' })).toBe(true);
  });

  it('syncs the clock only from fresh, non-cacheable answers', () => {
    expect(shouldSyncClock(headers({ 'cache-control': 'no-store' }))).toBe(true);
    expect(shouldSyncClock(headers({ 'cache-control': 'private, no-cache' }))).toBe(true);
    expect(shouldSyncClock(headers({ 'cache-control': 'public, max-age=60' }))).toBe(false);
    expect(shouldSyncClock(headers({ 'cache-control': 'no-store', age: '12' }))).toBe(false);
    expect(shouldSyncClock(headers({}))).toBe(false);
    expect(shouldSyncClock(undefined)).toBe(false);
  });

  it('maps proxy error pages to SERVICE_UNAVAILABLE and canonical bodies to their code', () => {
    expect(
      toRequestFailure({
        status: 'PARSING_ERROR',
        originalStatus: 502,
        data: '<html>',
        error: 'x',
      }),
    ).toEqual({
      status: 502,
      code: 'SERVICE_UNAVAILABLE',
      message: 'The service is temporarily unavailable',
    });
    expect(
      toRequestFailure({
        status: 503,
        data: { error: { code: 'SERVICE_UNAVAILABLE', message: 'later' } },
      }),
    ).toEqual({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'later',
    });
    expect(toRequestFailure({ status: 'FETCH_ERROR', error: 'down' }).code).toBe('NETWORK');
    expect(
      toRequestFailure({ status: 409, data: { error: { code: 'SOLD_OUT', message: 'none left' } } })
        .code,
    ).toBe('SOLD_OUT');
  });
});

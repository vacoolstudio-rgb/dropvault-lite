import { describe, expect, it } from 'vitest';

import { err, isErr, isOk, ok } from './result.js';

describe('Result', () => {
  it('ok carries the value', () => {
    const result = ok(42);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(42);
    expect(isOk(result)).toBe(true);
    expect(isErr(result)).toBe(false);
  });

  it('err carries the error', () => {
    const result = err('SOLD_OUT');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('SOLD_OUT');
    expect(isErr(result)).toBe(true);
    expect(isOk(result)).toBe(false);
  });
});

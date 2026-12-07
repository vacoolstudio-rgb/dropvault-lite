import { describe, expect, it } from 'vitest';

import { Prisma } from './prisma.client.js';
import { isRetryableTransactionError } from './transaction-runner.js';

const known = (
  code: string,
  meta?: Record<string, unknown>,
): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('failed', {
    code,
    clientVersion: 'test',
    ...(meta !== undefined && { meta }),
  });

describe('isRetryableTransactionError', () => {
  it('retries deadlocks and serialization failures only', () => {
    expect(isRetryableTransactionError(known('P2034'))).toBe(true);
    expect(isRetryableTransactionError(known('P2010', { code: '40P01' }))).toBe(true);
    expect(
      isRetryableTransactionError(
        known('P2010', { driverAdapterError: { cause: { originalCode: '40001' } } }),
      ),
    ).toBe(true);
    expect(isRetryableTransactionError(known('P2010', { code: '23505' }))).toBe(false);
    expect(isRetryableTransactionError(known('P2024'))).toBe(false);
    expect(isRetryableTransactionError(new Error('boom'))).toBe(false);
  });
});

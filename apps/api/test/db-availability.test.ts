import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestContext, type TestContext } from './helpers/test-app.js';

interface Deferred {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
}

// Promise.withResolvers is ES2024; the project lib is ES2023.
function deferred(): Deferred {
  const holder: { resolve: () => void } = {
    resolve: () => {
      // replaced by the executor below
    },
  };
  const promise = new Promise<void>((resolve) => {
    holder.resolve = resolve;
  });
  return { promise, resolve: () => holder.resolve() };
}

// A saturated pool must surface as 503 SERVICE_UNAVAILABLE, never as a 500.
describe('database unavailable -> 503', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext({
      env: { DB_POOL_MAX: '1' },
      prisma: { connectionTimeoutMillis: 300 },
    });
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('answers 503 while the only connection is held by another transaction', async () => {
    const gate = deferred();
    const inside = deferred();
    const busy = context.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1`;
        inside.resolve();
        await gate.promise;
      },
      { maxWait: 5000, timeout: 30_000 },
    );
    await inside.promise;

    // /api/games is cached in process and would stay green; probe the paths that must hit the database
    const ready = await context.app.inject({ method: 'GET', url: '/api/ready' });
    expect(ready.statusCode).toBe(503);
    const response = await context.app.inject({ method: 'GET', url: '/api/offers' });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ error: { code: 'SERVICE_UNAVAILABLE' } });

    gate.resolve();
    await busy;
    const recovered = await context.app.inject({ method: 'GET', url: '/api/offers' });
    expect(recovered.statusCode).toBe(200);
  });
});

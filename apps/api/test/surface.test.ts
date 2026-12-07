import { SERVER_TIME_HEADER } from '@dropvault/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runSeed, SEED_PASSWORD } from '../src/seed/run-seed.js';

import { createTestContext, type TestContext } from './helpers/test-app.js';

const ZERO = '00000000-0000-4000-8000-000000000000';
const PRIVATE_ROUTES: readonly { method: 'GET' | 'POST'; url: string; payload?: object }[] = [
  { method: 'GET', url: '/api/auth/me' },
  { method: 'GET', url: '/api/me/reservations' },
  { method: 'GET', url: '/api/me/purchases' },
  { method: 'POST', url: '/api/reservations', payload: { offerId: ZERO, qty: 1 } },
  { method: 'GET', url: `/api/reservations/${ZERO}` },
  { method: 'POST', url: '/api/payments', payload: { reservationId: ZERO } },
  { method: 'GET', url: `/api/payments/${ZERO}` },
  {
    method: 'POST',
    url: '/api/mock-provider/settle',
    payload: { paymentId: ZERO, outcome: 'succeeded' },
  },
  { method: 'POST', url: '/api/admin/offers', payload: {} },
  { method: 'GET', url: '/api/admin/orders' },
];

describe('api surface', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext();
  });

  afterAll(async () => {
    await context.app.close();
  });

  it.each(PRIVATE_ROUTES)(
    '$method $url answers 401 without a cookie',
    async ({ method, url, payload }) => {
      const response = await context.app.inject({
        method,
        url,
        ...(payload !== undefined && { payload }),
      });
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    },
  );

  it('stamps X-Server-Time on every response, errors included', async () => {
    const health = await context.app.inject({ method: 'GET', url: '/api/health' });
    const missing = await context.app.inject({ method: 'GET', url: '/api/nothing' });
    const unauthorized = await context.app.inject({ method: 'GET', url: '/api/auth/me' });
    for (const response of [health, missing, unauthorized]) {
      expect(response.headers[SERVER_TIME_HEADER]).toBe('2026-12-07T10:00:00.000Z');
    }
  });

  it('readiness answers 200 while the database is reachable', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/ready' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
  });

  it('the seeded players log in with the seed password', async () => {
    await runSeed(context.prisma, context.clock);
    for (const [username, role] of [
      ['alice', 'admin'],
      ['bob', 'player'],
    ] as const) {
      const response = await context.app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username, password: SEED_PASSWORD },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ player: { username, role } });
      expect(String(response.headers['set-cookie'])).toMatch(/Max-Age=86400/);
    }
  });
});

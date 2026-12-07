import { SERVER_TIME_HEADER } from '@dropvault/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createOffer, createPlayer, sessionCookie } from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const T0 = new Date('2026-12-07T18:00:00.000Z');

describe('cache policy and ETag', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext(T0);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('games are public for a minute, the catalogue revalidates, everything else is no-store', async () => {
    const games = await context.app.inject({ method: 'GET', url: '/api/games' });
    expect(games.headers['cache-control']).toBe('public, max-age=60, stale-while-revalidate=300');
    const offers = await context.app.inject({ method: 'GET', url: '/api/offers' });
    expect(offers.headers['cache-control']).toBe('private, no-cache');
    expect(offers.headers.etag).toMatch(/^W\//);
    const player = await createPlayer(context.prisma);
    const me = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: sessionCookie(context.config, player.id) },
    });
    expect(me.headers['cache-control']).toBe('no-store');
    expect(me.headers.etag).toBeUndefined();
    const health = await context.app.inject({ method: 'GET', url: '/api/health' });
    expect(health.headers['cache-control']).toBe('no-store');
  });

  it('an unchanged offer answers 304 to If-None-Match; a reservation changes the ETag', async () => {
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const first = await context.app.inject({ method: 'GET', url: `/api/offers/${offerId}` });
    expect(first.statusCode).toBe(200);
    const etag = first.headers.etag;
    expect(typeof etag).toBe('string');

    const revalidated = await context.app.inject({
      method: 'GET',
      url: `/api/offers/${offerId}`,
      headers: { 'if-none-match': String(etag) },
    });
    expect(revalidated.statusCode).toBe(304);
    expect(revalidated.body).toBe('');
    expect(revalidated.headers[SERVER_TIME_HEADER]).toBe(T0.toISOString());

    const player = await createPlayer(context.prisma);
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie: sessionCookie(context.config, player.id) },
      payload: { offerId, qty: 1 },
    });
    expect(reserved.statusCode).toBe(201);
    const changed = await context.app.inject({
      method: 'GET',
      url: `/api/offers/${offerId}`,
      headers: { 'if-none-match': String(etag) },
    });
    expect(changed.statusCode).toBe(200);
    expect(changed.headers.etag).not.toBe(etag);
  });
});

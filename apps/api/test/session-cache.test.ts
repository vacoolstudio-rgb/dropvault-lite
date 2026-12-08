import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPlayer, sessionCookie } from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const T0 = new Date('2026-12-07T19:00:00.000Z');
const SESSION_CACHE_TTL_MS = 30_000;
const SESSION_TTL_MS = 24 * 3_600_000;

// Known limitation made explicit: a resolved session is cached for 30 s per player id.
describe('session cache', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext(T0);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('a deleted player is still accepted until the cache entry expires, then gets 401', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const first = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(first.statusCode).toBe(200);

    await context.prisma.player.delete({ where: { id: player.id } });
    const cached = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(cached.statusCode).toBe(200);

    context.clock.advance(SESSION_CACHE_TTL_MS + 1);
    const expired = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(expired.statusCode).toBe(401);
  });

  it('logout forgets the cached session at once', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const signedIn = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(signedIn.statusCode).toBe(200);
    await context.prisma.player.delete({ where: { id: player.id } });
    const logout = await context.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    expect(logout.statusCode).toBe(204);
    const afterLogout = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('a cookie older than SESSION_TTL_HOURS is refused by the server clock, whatever the browser kept', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id, context.clock.now());
    const fresh = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(fresh.statusCode).toBe(200);
    context.clock.advance(SESSION_TTL_MS + 60_000);
    const stale = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(stale.statusCode).toBe(401);
    context.clock.set(T0);
  });
});

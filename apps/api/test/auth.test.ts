import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPlayer, loginAs, TEST_PASSWORD } from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

describe('identity (R15, R17)', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext();
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('logs a seeded-style player in with a signed httpOnly cookie and answers /me', async () => {
    const player = await createPlayer(context.prisma);
    const login = await context.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: player.username, password: TEST_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json()).toEqual({
      player: { id: player.id, username: player.username, role: 'player' },
    });
    const cookieHeader = String(login.headers['set-cookie']);
    expect(cookieHeader).toMatch(/^sid=/);
    expect(cookieHeader).toMatch(/HttpOnly/);
    expect(cookieHeader).toMatch(/SameSite=Lax/);

    const cookie = await loginAs(context.app, player.username);
    const me = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toEqual({
      player: { id: player.id, username: player.username, role: 'player' },
    });
  });

  it('rejects a wrong password and an unknown user with the same 401 body', async () => {
    const player = await createPlayer(context.prisma);
    const wrong = await context.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: player.username, password: 'nope' },
    });
    const unknown = await context.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'nobody-here', password: 'nope' },
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
    expect(wrong.json()).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });
  });

  it('answers 401 UNAUTHORIZED without a cookie and with a forged one', async () => {
    const none = await context.app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(none.statusCode).toBe(401);
    expect(none.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    const forged = await context.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: 'sid=00000000-0000-0000-0000-000000000000.bogus' },
    });
    expect(forged.statusCode).toBe(401);
  });

  it('logout clears the cookie', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = await loginAs(context.app, player.username);
    const logout = await context.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    });
    expect(logout.statusCode).toBe(204);
    expect(String(logout.headers['set-cookie'])).toMatch(/^sid=;/);
  });

  it('returns the canonical 400 body for an invalid payload', async () => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {},
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    expect(response.json<{ error: { details: unknown[] } }>().error.details.length).toBeGreaterThan(
      0,
    );
  });

  it('returns the canonical 404 body for an unknown route', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/nothing' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

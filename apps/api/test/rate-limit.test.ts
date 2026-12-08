import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPlayer, TEST_PASSWORD } from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

// The login limiter is off under NODE_ENV=test; this context opts back in to prove it works.
describe('login rate limit', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext({ env: { NODE_ENV: 'development' } });
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('answers 429 with Retry-After after 10 attempts per minute for one ip and username', async () => {
    const player = await createPlayer(context.prisma);
    const attempt = (password: string) =>
      context.app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: player.username, password },
      });
    for (let index = 0; index < 10; index += 1) {
      const refused = await attempt('wrong');
      expect(refused.statusCode).toBe(401);
    }
    const limited = await attempt(TEST_PASSWORD);
    expect(limited.statusCode).toBe(429);
    expect(limited.json()).toMatchObject({ error: { code: 'TOO_MANY_REQUESTS' } });
    expect(limited.headers['retry-after']).toBeDefined();

    // another username from the same ip is not affected
    const other = await createPlayer(context.prisma);
    const fresh = await context.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: other.username, password: TEST_PASSWORD },
    });
    expect(fresh.statusCode).toBe(200);
  });
});

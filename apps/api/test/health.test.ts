import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type App, buildApp, SERVER_TIME_HEADER } from '../src/app.js';
import { FakeClock } from '../src/shared/clock/fake.clock.js';
import { ConfigService } from '../src/shared/config/config.service.js';

const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://dropvault:dropvault@localhost:5432/dropvault_test',
  SESSION_SECRET: 'integration-test-session-secret-0123456789',
  WEBHOOK_SECRET: 'integration-test-webhook-secret-0123456789',
  LOG_LEVEL: 'silent',
};

describe('GET /api/health', () => {
  const clock = new FakeClock(new Date('2026-12-07T10:00:00.000Z'));
  let app: App;

  beforeAll(async () => {
    const config = ConfigService.load(testEnv);
    if (!config.ok) throw new Error('test env invalid');
    app = buildApp({ config: config.value, clock });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers ok and stamps the server time from the Clock port', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
    expect(response.headers[SERVER_TIME_HEADER]).toBe('2026-12-07T10:00:00.000Z');
  });
});

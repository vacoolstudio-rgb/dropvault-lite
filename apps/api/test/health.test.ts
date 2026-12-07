import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SERVER_TIME_HEADER } from '../src/app.module.js';

import { createTestContext, type TestContext } from './helpers/test-app.js';

describe('GET /api/health', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext();
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('answers ok and stamps the server time from the Clock port', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
    expect(response.headers[SERVER_TIME_HEADER]).toBe('2026-12-07T10:00:00.000Z');
  });
});

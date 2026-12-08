import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestContext, type TestContext } from './helpers/test-app.js';

// docs/PLAN.md §2, with Fastify params written the OpenAPI way.
const PLAN_PATHS: readonly (readonly [method: string, path: string])[] = [
  ['post', '/api/auth/login'],
  ['get', '/api/offers'],
  ['post', '/api/reservations'],
  ['get', '/api/me/reservations'],
  ['post', '/api/payments'],
  ['get', '/api/payments/{id}'],
  ['post', '/api/mock-provider/settle'],
  ['get', '/api/me/purchases'],
  ['post', '/api/admin/offers'],
  ['get', '/api/admin/orders'],
  ['get', '/api/health'],
  ['get', '/api/ready'],
];

interface Operation {
  readonly responses: Record<string, unknown>;
}
interface OpenApiDocument {
  readonly openapi: string;
  readonly paths: Record<string, Record<string, Operation>>;
}

describe('OpenAPI document', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestContext();
  });
  afterAll(async () => {
    await context.app.close();
  });

  it('serves /docs/json with every path of PLAN §2 and the canonical error body as default', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/docs/json' });
    expect(response.statusCode).toBe(200);
    const document = response.json<OpenApiDocument>();
    expect(document.openapi).toBe('3.1.0');
    for (const [method, path] of PLAN_PATHS) {
      const operation = document.paths[path]?.[method];
      expect(operation, `${method.toUpperCase()} ${path}`).toBeDefined();
      expect(
        operation?.responses['default'],
        `${method.toUpperCase()} ${path} default`,
      ).toHaveProperty('description');
    }
    // the documentation routes do not document themselves
    expect(Object.keys(document.paths)).not.toContain('/docs/json');
    expect(Object.keys(document.paths)).not.toContain('/docs');
  });

  it('serves the Swagger UI page at /docs', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/docs' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.body).toContain('/docs/json');
  });
});

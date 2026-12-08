import { apiErrorSchema } from '@dropvault/contracts';
import { fastifySwagger, type SwaggerTransform } from '@fastify/swagger';
import type { FastifySchema } from 'fastify';
import { jsonSchemaTransform } from 'fastify-type-provider-zod';

import type { App } from './app.types.js';

const SWAGGER_UI_VERSION = '5.31.0';
const SWAGGER_UI = `https://cdn.jsdelivr.net/npm/swagger-ui-dist@${SWAGGER_UI_VERSION}`;

// Every route answers errors with the canonical body (docs/PLAN.md §2); the document says so once
// per operation through the `default` response instead of repeating it in every controller.
// Fastify hands routes without a schema over as undefined, whatever the type says.
const withDefaultError = (schema: FastifySchema | undefined): FastifySchema => {
  const response =
    typeof schema?.response === 'object' && schema.response !== null ? schema.response : {};
  return { ...schema, response: { default: apiErrorSchema, ...response } };
};

const transform: SwaggerTransform = (input) =>
  jsonSchemaTransform({ ...input, schema: withDefaultError(input.schema) });

const DOCS_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>DropVault Lite API</title>
<link rel="stylesheet" href="${SWAGGER_UI}/swagger-ui.css" />
</head>
<body>
<div id="swagger-ui"></div>
<script src="${SWAGGER_UI}/swagger-ui-bundle.js"></script>
<script>
  window.ui = SwaggerUIBundle({ url: '/docs/json', dom_id: '#swagger-ui' });
</script>
</body>
</html>
`;

// OpenAPI 3.1 generated from the zod route schemas; must be registered before any route.
export async function registerOpenApi(app: App): Promise<void> {
  await app.register(fastifySwagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'DropVault Lite API',
        version: '1.0.0',
        description:
          'Limited drops: reserve 1–3 units for 5 minutes, pay through the mock provider, the ' +
          'purchase is confirmed only by its signed webhook.',
      },
    },
    transform,
  });
  app.get('/docs/json', { logLevel: 'silent', schema: { hide: true } }, () => app.swagger());
  app.get('/docs', { logLevel: 'silent', schema: { hide: true } }, async (_request, reply) => {
    await reply.type('text/html; charset=utf-8').send(DOCS_HTML);
  });
}

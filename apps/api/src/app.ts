import { healthResponseSchema } from '@dropvault/contracts';
import {
  fastify,
  type FastifyBaseLogger,
  type FastifyInstance,
  type RawReplyDefaultExpression,
  type RawRequestDefaultExpression,
  type RawServerDefault,
} from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';

import type { ConfigService } from './shared/config/config.service.js';
import type { Clock } from './shared/core/clock.interface.js';
import type { PrismaClient } from './shared/db/prisma.client.js';

export type App = FastifyInstance<
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  ZodTypeProvider
>;

export interface AppDependencies {
  readonly config: ConfigService;
  readonly clock: Clock;
  readonly prisma: PrismaClient;
}

// Every response carries the server's clock; the SPA derives all countdowns from it.
export const SERVER_TIME_HEADER = 'x-server-time';

export function buildApp({ config, clock, prisma }: AppDependencies): App {
  const app = fastify({
    logger: { level: config.get('LOG_LEVEL') },
  }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onClose', async () => {
    await prisma.$disconnect();
  });

  app.addHook('onRequest', (_request, reply, done) => {
    void reply.header(SERVER_TIME_HEADER, clock.now().toISOString());
    done();
  });

  app.get('/api/health', { schema: { response: { 200: healthResponseSchema } } }, () => ({
    ok: true as const,
  }));

  return app;
}

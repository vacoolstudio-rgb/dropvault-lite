import {
  apiErrorSchema,
  healthResponseSchema,
  SERVER_TIME_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
} from '@dropvault/contracts';
import { fastifyCookie } from '@fastify/cookie';
import { fastifyEtag } from '@fastify/etag';
import { fastifyRateLimit } from '@fastify/rate-limit';
import { fastify } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';

import { type CatalogModule, createCatalogModule } from './modules/catalog/catalog.module.js';
import {
  type CheckoutModule,
  createCheckoutModule,
  httpWebhookTransport,
  type WebhookTransport,
} from './modules/checkout/checkout.module.js';
import { createIdentityModule, type IdentityModule } from './modules/identity/identity.module.js';
import {
  createInventoryModule,
  type InventoryModule,
} from './modules/inventory/inventory.module.js';
import type { ConfigService } from './shared/config/config.service.js';
import type { Clock } from './shared/core/clock.interface.js';
import type { IdGenerator } from './shared/core/id-generator.interface.js';
import type { PrismaClient } from './shared/db/prisma.client.js';
import type { App } from './shared/http/app.types.js';
import { registerCachePolicy } from './shared/http/cache-policy.js';
import { registerErrorHandling } from './shared/http/error-handler.js';
import { registerOpenApi } from './shared/http/openapi.js';
import { createSecretMasker, databasePasswordOf } from './shared/http/secret-mask.js';
import { PinoLogger } from './shared/logging/pino.logger.js';

const READY_TIMEOUT_MS = 1000;
const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'] as const;
type LogLevel = (typeof LEVELS)[number];

// Polling routes log at warn, but never below the configured level (silent in tests stays silent).
const quietRouteLevel = (configured: LogLevel): LogLevel =>
  LEVELS.indexOf(configured) > LEVELS.indexOf('warn') ? configured : 'warn';

async function isDatabaseAnswering(prisma: PrismaClient, timeoutMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  try {
    const isUp = async (): Promise<boolean> => {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    };
    return await Promise.race([isUp(), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export interface AppOptions {
  readonly config: ConfigService;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly prisma: PrismaClient;
  // The expiry sweeper runs in the process only; tests drive releaseExpired by hand.
  readonly startSweeper: boolean;
  // tests capture log lines through their own stream
  readonly loggerStream?: NodeJS.WritableStream;
  // tests deliver the mock provider's webhook in-process; the default is HTTP over loopback
  readonly webhookTransport?: (app: App) => WebhookTransport;
}

// Composition root: builds Fastify, creates the modules and registers them in a fixed order.
export class AppModule {
  static async build({
    config,
    clock,
    ids,
    prisma,
    startSweeper,
    loggerStream,
    webhookTransport,
  }: AppOptions): Promise<AppModule> {
    const app = fastify({
      logger: {
        level: config.get('LOG_LEVEL'),
        // cookies and signatures never reach the log, even at trace level
        redact: [
          'req.headers.cookie',
          `req.headers["${WEBHOOK_SIGNATURE_HEADER}"]`,
          'res.headers["set-cookie"]',
        ],
        ...(loggerStream !== undefined && { stream: loggerStream }),
      },
    }).withTypeProvider<ZodTypeProvider>();
    const mask = createSecretMasker(
      [
        config.get('SESSION_SECRET'),
        config.get('WEBHOOK_SECRET'),
        databasePasswordOf(config.get('DATABASE_URL')),
      ].filter((secret): secret is string => secret !== undefined),
    );
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    await app.register(fastifyCookie, { secret: config.get('SESSION_SECRET') });
    // weak ETag over the body; the catalogue revalidates with If-None-Match -> 304
    await app.register(fastifyEtag, { weak: true });
    // Only the login route opts in (see identity); runs after body parsing so the username can key it.
    await app.register(fastifyRateLimit, { global: false, hook: 'preValidation' });
    registerErrorHandling(app, mask);
    registerCachePolicy(app);
    // collects every route below into /docs/json; registered before the first route on purpose
    await registerOpenApi(app);

    app.addHook('onRequest', (request, reply, done) => {
      void reply.header(SERVER_TIME_HEADER, clock.now().toISOString());
      void reply.header('x-request-id', request.id);
      done();
    });
    app.addHook('onClose', async () => {
      await prisma.$disconnect();
    });
    // liveness probe hit every few seconds by compose; keep it out of the request log
    app.get(
      '/api/health',
      { logLevel: 'silent', schema: { response: { 200: healthResponseSchema } } },
      () => ({
        ok: true as const,
      }),
    );
    // readiness: the database answers SELECT 1 within a second; compose waits on this one.
    app.get(
      '/api/ready',
      {
        logLevel: 'silent',
        schema: { response: { 200: healthResponseSchema, 503: apiErrorSchema } },
      },
      async (_request, reply) => {
        const isReady = await isDatabaseAnswering(prisma, READY_TIMEOUT_MS);
        if (!isReady) void reply.status(503);
        return isReady
          ? { ok: true as const }
          : {
              error: { code: 'SERVICE_UNAVAILABLE' as const, message: 'Database is not reachable' },
            };
      },
    );

    // Order matters: identity goes first because it owns the session guards that every other
    // module receives as a dependency; inventory needs only identity and exports the fulfilment
    // port; checkout receives that port, so it comes after inventory and never the other way
    // round. Catalog only reads over the same tables (plus admin creates), so it goes last.
    const quietLogLevel = quietRouteLevel(config.get('LOG_LEVEL'));
    const moduleLogger = (name: string): PinoLogger =>
      new PinoLogger(app.log.child({ module: name }));
    const identity = createIdentityModule({ prisma, config, clock, logger: moduleLogger('auth') });
    const routeOptions = { quietLogLevel };
    const inventory = createInventoryModule({
      prisma,
      clock,
      ids,
      config,
      guards: identity.guards,
      log: app.log,
      logger: moduleLogger('reservation'),
      ...routeOptions,
    });
    const checkout = createCheckoutModule({
      prisma,
      clock,
      ids,
      config,
      guards: identity.guards,
      fulfilmentFor: inventory.fulfilmentFor,
      log: app.log,
      logger: moduleLogger('checkout'),
      // The mock provider talks to this very process over loopback (docs/PLAN.md §5).
      webhookUrl: `http://127.0.0.1:${config.get('PORT')}/api/webhooks/payment`,
      webhookTransport:
        webhookTransport === undefined ? httpWebhookTransport() : webhookTransport(app),
      ...routeOptions,
    });
    const catalog = createCatalogModule({
      prisma,
      clock,
      ids,
      guards: identity.guards,
      logger: moduleLogger('admin'),
      ...routeOptions,
    });
    for (const module of [identity, inventory, checkout, catalog]) {
      for (const controller of module.controllers) controller.register(app);
    }

    if (startSweeper) {
      app.addHook('onReady', (done) => {
        inventory.scheduler.start(app.log);
        done();
      });
      app.addHook('onClose', (_instance, done) => {
        inventory.scheduler.stop();
        done();
      });
    }

    return new AppModule(app, identity, inventory, checkout, catalog);
  }

  private constructor(
    readonly app: App,
    readonly identity: IdentityModule,
    readonly inventory: InventoryModule,
    readonly checkout: CheckoutModule,
    readonly catalog: CatalogModule,
  ) {}
}

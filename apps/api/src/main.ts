import { AppModule } from './app.module.js';
import { SystemClock } from './shared/clock/system.clock.js';
import { ConfigService } from './shared/config/config.service.js';
import { createPrismaClient } from './shared/db/prisma.client.js';
import { RandomIdGenerator } from './shared/ids/random-id.generator.js';

// Process concerns only: config, database, graceful shutdown. Wiring lives in AppModule.
const configResult = ConfigService.load(process.env);

if (configResult.ok) {
  const config = configResult.value;
  const prisma = createPrismaClient(config);
  const { app } = await AppModule.build({
    config,
    clock: new SystemClock(),
    ids: new RandomIdGenerator(),
    prisma,
    startSweeper: true,
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    app.log.info({ signal }, 'shutting down');
    void app.close();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  await app.listen({ port: config.get('PORT'), host: '0.0.0.0' });
} else {
  // eslint-disable-next-line no-console -- the logger is configured from env, which failed to parse
  console.error('Invalid environment:', configResult.error.issues);
  process.exitCode = 1;
}

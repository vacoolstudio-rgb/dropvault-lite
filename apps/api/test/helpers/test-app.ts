import { AppModule } from '../../src/app.module.js';
import { FakeClock } from '../../src/shared/clock/fake.clock.js';
import { ConfigService } from '../../src/shared/config/config.service.js';
import { createPrismaClient, type PrismaClient } from '../../src/shared/db/prisma.client.js';
import type { App } from '../../src/shared/http/app.types.js';
import { RandomIdGenerator } from '../../src/shared/ids/random-id.generator.js';

import { testEnv } from './test-env.js';

export interface TestContext {
  readonly app: App;
  readonly modules: AppModule;
  readonly clock: FakeClock;
  readonly prisma: PrismaClient;
  readonly config: ConfigService;
}

export function loadTestConfig(): ConfigService {
  const config = ConfigService.load(testEnv);
  if (!config.ok) throw new Error(`test env invalid: ${JSON.stringify(config.error.issues)}`);
  return config.value;
}

export async function createTestContext(
  start = new Date('2026-12-07T10:00:00.000Z'),
): Promise<TestContext> {
  const config = loadTestConfig();
  const clock = new FakeClock(start);
  const prisma = createPrismaClient(config);
  const modules = await AppModule.build({
    config,
    clock,
    ids: new RandomIdGenerator(),
    prisma,
    startSweeper: false,
  });
  await modules.app.ready();
  return { app: modules.app, modules, clock, prisma, config };
}

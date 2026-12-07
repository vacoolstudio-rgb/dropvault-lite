import { type App, buildApp } from '../../src/app.js';
import { FakeClock } from '../../src/shared/clock/fake.clock.js';
import { ConfigService } from '../../src/shared/config/config.service.js';
import { createPrismaClient, type PrismaClient } from '../../src/shared/db/prisma.client.js';

import { testEnv } from './test-env.js';

export interface TestContext {
  readonly app: App;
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
  const app = buildApp({ config, clock, prisma });
  await app.ready();
  return { app, clock, prisma, config };
}

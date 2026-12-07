import { AppModule } from '../../src/app.module.js';
import { FakeClock } from '../../src/shared/clock/fake.clock.js';
import { ConfigService } from '../../src/shared/config/config.service.js';
import {
  createPrismaClient,
  type PrismaClient,
  type PrismaClientOptions,
} from '../../src/shared/db/prisma.client.js';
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

export function loadTestConfig(overrides: Readonly<Record<string, string>> = {}): ConfigService {
  const config = ConfigService.load({ ...testEnv, ...overrides });
  if (!config.ok) throw new Error(`test env invalid: ${JSON.stringify(config.error.issues)}`);
  return config.value;
}

export interface TestContextOptions {
  readonly start?: Date;
  readonly env?: Readonly<Record<string, string>>;
  readonly prisma?: PrismaClientOptions;
  readonly loggerStream?: NodeJS.WritableStream;
}

export async function createTestContext(
  startOrOptions: Date | TestContextOptions = new Date('2026-12-07T10:00:00.000Z'),
): Promise<TestContext> {
  const options = startOrOptions instanceof Date ? { start: startOrOptions } : startOrOptions;
  const config = loadTestConfig(options.env ?? {});
  const clock = new FakeClock(options.start ?? new Date('2026-12-07T10:00:00.000Z'));
  const prisma = createPrismaClient(config, options.prisma ?? {});
  const modules = await AppModule.build({
    config,
    clock,
    ids: new RandomIdGenerator(),
    prisma,
    startSweeper: false,
    ...(options.loggerStream !== undefined && { loggerStream: options.loggerStream }),
  });
  await modules.app.ready();
  return { app: modules.app, modules, clock, prisma, config };
}

import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { TEST_DATABASE_URL } from './helpers/test-env.js';

// Applies the migrations to the test database once per vitest run, then empties every table so a
// run never depends on what the previous one left behind.
export async function setup(): Promise<void> {
  const apiDir = path.resolve(process.cwd(), 'apps/api');
  const prismaCli = path.resolve(process.cwd(), 'node_modules/prisma/build/index.js');
  const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: apiDir,
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`prisma migrate deploy failed for ${TEST_DATABASE_URL}`);
  }
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: TEST_DATABASE_URL, max: 1 }),
  });
  try {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE webhook_inbox, orders, payments, reservations, offer_inventory, offers, games, players CASCADE',
    );
  } finally {
    await prisma.$disconnect();
  }
}

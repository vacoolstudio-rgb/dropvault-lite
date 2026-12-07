import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { TEST_DATABASE_URL } from './helpers/test-env.js';

// Applies the migrations to the test database once per vitest run, through the Prisma CLI.
export function setup(): void {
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
}

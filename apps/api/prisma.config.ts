import path from 'node:path';

import { defineConfig, env } from 'prisma/config';

// Local development reads ../../.env; docker compose and CI pass variables directly.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, '../../.env'));
} catch {
  // no .env file: environment must already be set
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx src/seed.ts' },
  datasource: { url: env('DATABASE_URL') },
});

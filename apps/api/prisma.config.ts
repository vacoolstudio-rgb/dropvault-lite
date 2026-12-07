import path from 'node:path';

import { defineConfig } from 'prisma/config';

// Local development reads ../../.env; docker compose and CI pass variables directly.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, '../../.env'));
} catch {
  // no .env file: environment must already be set
}

// `prisma generate` runs in the image build with no database; only migrate/diff need the URL.
const databaseUrl = process.env['DATABASE_URL'];

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx src/seed.ts' },
  ...(databaseUrl !== undefined && { datasource: { url: databaseUrl } }),
});

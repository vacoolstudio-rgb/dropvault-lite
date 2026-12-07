import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '@prisma/client';

import type { ConfigService } from '../config/config.service.js';

export { Prisma, PrismaClient } from '@prisma/client';

// A client or an interactive transaction: repositories accept either.
export type Db = PrismaClient | Prisma.TransactionClient;

// Pool settings travel as adapter options, never as DATABASE_URL parameters (CLAUDE.md §2).
export function createPrismaClient(config: ConfigService): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: config.get('DATABASE_URL'),
    max: config.get('DB_POOL_MAX'),
  });
  return new PrismaClient({ adapter });
}

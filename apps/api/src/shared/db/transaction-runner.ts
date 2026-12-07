import type { Err, Result } from '../core/result.js';

import { type Db, Prisma, type PrismaClient } from './prisma.client.js';

class RollbackSignal extends Error {
  constructor() {
    super('rollback');
    this.name = 'RollbackSignal';
  }
}

// READ COMMITTED set explicitly; commits on Ok, rolls back on Err (CLAUDE.md §2).
// Each module wraps it into its own UnitOfWork that hands out repositories instead of a Db.
export class TransactionRunner {
  constructor(private readonly prisma: PrismaClient) {}

  async run<T, E>(work: (db: Db) => Promise<Result<T, E>>): Promise<Result<T, E>> {
    const outcome: { failure?: Err<E> } = {};
    try {
      return await this.prisma.$transaction(
        async (db) => {
          const result = await work(db);
          if (!result.ok) {
            outcome.failure = result;
            throw new RollbackSignal();
          }
          return result;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error: unknown) {
      if (error instanceof RollbackSignal && outcome.failure !== undefined) return outcome.failure;
      throw error;
    }
  }
}

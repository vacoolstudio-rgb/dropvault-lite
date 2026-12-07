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
        // explicit: the 2 s defaults turn a busy pool on a slow machine into P2024 and a 500
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          maxWait: 10_000,
          timeout: 10_000,
        },
      );
    } catch (error: unknown) {
      if (error instanceof RollbackSignal && outcome.failure !== undefined) return outcome.failure;
      throw error;
    }
  }
}

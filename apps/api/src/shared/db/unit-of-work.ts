import type { Err, Result } from '../core/result.js';

import { type Db, Prisma, type PrismaClient } from './prisma.client.js';

class RollbackSignal extends Error {
  constructor() {
    super('rollback');
    this.name = 'RollbackSignal';
  }
}

// READ COMMITTED set explicitly; commits on Ok, rolls back on Err (CLAUDE.md §2).
export class UnitOfWork {
  constructor(private readonly prisma: PrismaClient) {}

  async run<T, E>(work: (tx: Db) => Promise<Result<T, E>>): Promise<Result<T, E>> {
    const outcome: { failure?: Err<E> } = {};
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const result = await work(tx);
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

import type { PrismaClient } from '../../../shared/db/prisma.client.js';
import { TransactionRunner } from '../../../shared/db/transaction-runner.js';
import type { UnitOfWork } from '../application/index.js';

import { PrismaReservationRepository } from './repositories/reservation.repository.js';

export function createInventoryUnitOfWork(prisma: PrismaClient): UnitOfWork {
  const runner = new TransactionRunner(prisma);
  return {
    run: (work) => runner.run((db) => work({ reservations: new PrismaReservationRepository(db) })),
  };
}

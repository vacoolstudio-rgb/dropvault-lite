import type { FastifyBaseLogger } from 'fastify';

import type { Db, PrismaClient } from '../../../shared/db/prisma.client.js';
import { TransactionRunner } from '../../../shared/db/transaction-runner.js';
import type { ReservationFulfilment, UnitOfWork } from '../application/index.js';

import { PrismaOrderRepository } from './repositories/order.repository.js';
import { PrismaPaymentRepository } from './repositories/payment.repository.js';
import { PrismaWebhookInboxRepository } from './repositories/webhook-inbox.repository.js';

export type FulfilmentFactory = (db: Db) => ReservationFulfilment;

export function createCheckoutUnitOfWork(
  prisma: PrismaClient,
  fulfilmentFor: FulfilmentFactory,
  log?: FastifyBaseLogger,
): UnitOfWork {
  const runner = new TransactionRunner(prisma, log);
  return {
    run: (work) =>
      runner.run((db) =>
        work({
          payments: new PrismaPaymentRepository(db),
          inbox: new PrismaWebhookInboxRepository(db),
          orders: new PrismaOrderRepository(db),
          fulfilment: fulfilmentFor(db),
        }),
      ),
  };
}

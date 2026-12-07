import type { Db } from '../../../shared/db/prisma.client.js';
import type { PaymentRepositoryFactory } from '../application/index.js';

import { PrismaPaymentRepository } from './repositories/payment.repository.js';

export const paymentRepositoryFactory: PaymentRepositoryFactory = (tx: Db) =>
  new PrismaPaymentRepository(tx);

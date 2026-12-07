import type { Result } from '../../../../shared/core/result.js';
import type { Db } from '../../../../shared/db/prisma.client.js';
import type { PaymentRepository } from '../../domain/index.js';

export type Tx = Db;

export interface UnitOfWork {
  run<T, E>(work: (tx: Tx) => Promise<Result<T, E>>): Promise<Result<T, E>>;
}

export type PaymentRepositoryFactory = (tx: Tx) => PaymentRepository;

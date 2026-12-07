import type { Result } from '../../../../shared/core/result.js';
import type { Db } from '../../../../shared/db/prisma.client.js';
import type { ReservationRepository } from '../../domain/index.js';

// The transaction handle this module's repositories are bound to.
export type Tx = Db;

export interface UnitOfWork {
  run<T, E>(work: (tx: Tx) => Promise<Result<T, E>>): Promise<Result<T, E>>;
}

export type ReservationRepositoryFactory = (tx: Tx) => ReservationRepository;

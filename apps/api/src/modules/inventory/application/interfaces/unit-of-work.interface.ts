import type { Result } from '../../../../shared/core/result.js';
import type { ReservationRepository } from '../../domain/index.js';

// What a transaction hands to the inventory use cases: repositories, never a database handle.
export interface InventoryTx {
  readonly reservations: ReservationRepository;
}

export interface UnitOfWork {
  run<T, E>(work: (tx: InventoryTx) => Promise<Result<T, E>>): Promise<Result<T, E>>;
}

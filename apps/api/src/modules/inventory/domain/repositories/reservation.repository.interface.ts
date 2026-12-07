import type { Result } from '../../../../shared/core/result.js';
import type { Reservation } from '../entities/reservation.entity.js';
import type { InventoryError } from '../inventory.errors.js';

export interface ReserveCommand {
  readonly reservationId: string;
  readonly offerId: string;
  readonly playerId: string;
  readonly qty: number;
  readonly now: Date;
  readonly expiresAt: Date;
}

// Bound to one transaction when it writes (docs/PLAN.md §3), to the client when it reads.
export interface ReservationRepository {
  reserve(command: ReserveCommand): Promise<Result<Reservation, InventoryError>>;
  // Flips expired active rows and returns their units to stock; returns the released unit count.
  releaseExpired(now: Date, offerId?: string): Promise<number>;
  findById(id: string): Promise<Reservation | null>;
  findLiveByPlayer(playerId: string, now: Date): Promise<readonly Reservation[]>;
}

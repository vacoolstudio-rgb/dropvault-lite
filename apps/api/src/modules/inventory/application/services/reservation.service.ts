import { randomUUID } from 'node:crypto';

import type { Clock } from '../../../../shared/core/clock.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  expiryFor,
  type InventoryError,
  type Reservation,
  type ReservationRepository,
  reservationNotFound,
} from '../../domain/index.js';
import type {
  ReservationRepositoryFactory,
  UnitOfWork,
} from '../interfaces/unit-of-work.interface.js';

export interface ReservationServiceDependencies {
  readonly clock: Clock;
  readonly uow: UnitOfWork;
  readonly repositoryFor: ReservationRepositoryFactory;
  readonly repository: ReservationRepository;
  readonly ttlMinutes: number;
}

const RETRY_AFTER_RELEASE = new Set<InventoryError['code']>(['SOLD_OUT', 'ALREADY_RESERVED']);

export class ReservationService {
  constructor(private readonly deps: ReservationServiceDependencies) {}

  private attempt(
    playerId: string,
    offerId: string,
    qty: number,
  ): Promise<Result<Reservation, InventoryError>> {
    const now = this.deps.clock.now();
    return this.deps.uow.run((tx) =>
      this.deps.repositoryFor(tx).reserve({
        reservationId: randomUUID(),
        offerId,
        playerId,
        qty,
        now,
        expiresAt: expiryFor(now, this.deps.ttlMinutes),
      }),
    );
  }

  // docs/PLAN.md §3: one transaction; on SOLD_OUT / ALREADY_RESERVED release this offer's expired
  // rows in a separate short transaction and retry once, only if something was released (D2).
  async reserve(
    playerId: string,
    offerId: string,
    qty: number,
  ): Promise<Result<Reservation, InventoryError>> {
    const first = await this.attempt(playerId, offerId, qty);
    if (first.ok || !RETRY_AFTER_RELEASE.has(first.error.code)) return first;
    const released = await this.releaseExpired(offerId);
    return released > 0 ? this.attempt(playerId, offerId, qty) : first;
  }

  // Sweeper entry point (all offers) and the retry path (one offer).
  async releaseExpired(offerId?: string): Promise<number> {
    const now = this.deps.clock.now();
    const result = await this.deps.uow.run(async (tx) =>
      ok(await this.deps.repositoryFor(tx).releaseExpired(now, offerId)),
    );
    return result.ok ? result.value : 0;
  }

  // Owner is the session player; another player's reservation is reported as missing (R17).
  async getOwned(
    playerId: string,
    reservationId: string,
  ): Promise<Result<Reservation, InventoryError>> {
    const reservation = await this.deps.repository.findById(reservationId);
    return reservation?.playerId === playerId ? ok(reservation) : err(reservationNotFound());
  }

  listLive(playerId: string): Promise<readonly Reservation[]> {
    return this.deps.repository.findLiveByPlayer(playerId, this.deps.clock.now());
  }
}

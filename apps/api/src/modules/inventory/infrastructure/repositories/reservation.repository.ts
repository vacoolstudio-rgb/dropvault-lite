import { InvariantViolation } from '../../../../shared/core/invariant-violation.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from '../../../../shared/db/pg-error.js';
import { type Db, Prisma } from '../../../../shared/db/prisma.client.js';
import {
  alreadyReserved,
  type InventoryError,
  offerNotFound,
  offerNotOpen,
  playerLimitExceeded,
  type Reservation,
  type ReservationRepository,
  type ReserveCommand,
  soldOut,
} from '../../domain/index.js';

interface OfferRow {
  opens_at: Date;
  per_player_limit: number | null;
}
interface UsedRow {
  used: number;
}
interface OpensAtRow {
  opens_at: Date;
}
interface ReleasedRow {
  q: number;
  expected: number;
}

// Statement order inside reserve() respects the lock order reservations -> offer_inventory.
export class PrismaReservationRepository implements ReservationRepository {
  constructor(private readonly db: Db) {}

  async reserve(command: ReserveCommand): Promise<Result<Reservation, InventoryError>> {
    const { reservationId, offerId, playerId, qty, now, expiresAt } = command;

    // Fast refusals before any write: an unknown or not-yet-open offer leaves no dead tuple behind.
    // The conditional UPDATE below stays the only guard of stock and time.
    const offers = await this.db.$queryRaw<OfferRow[]>`
      SELECT o.opens_at, i.per_player_limit
      FROM offers o JOIN offer_inventory i ON i.offer_id = o.id
      WHERE o.id = ${offerId}::uuid`;
    const limitRow = offers[0];
    if (limitRow === undefined) return err(offerNotFound());
    if (limitRow.opens_at.getTime() > now.getTime()) return err(offerNotOpen());

    try {
      await this.db.$executeRaw`
        INSERT INTO reservations (id, offer_id, player_id, qty, status, expires_at, created_at)
        VALUES (${reservationId}::uuid, ${offerId}::uuid, ${playerId}::uuid, ${qty}, 'active',
                ${expiresAt}::timestamptz, ${now}::timestamptz)`;
    } catch (error: unknown) {
      const code = pgErrorCode(error);
      if (code === PG_UNIQUE_VIOLATION) return err(alreadyReserved());
      if (code === PG_FOREIGN_KEY_VIOLATION) return err(offerNotFound());
      throw error;
    }

    if (limitRow.per_player_limit !== null) {
      const usedRows = await this.db.$queryRaw<UsedRow[]>`
        SELECT COALESCE(SUM(qty), 0)::int AS used FROM reservations
        WHERE player_id = ${playerId}::uuid AND offer_id = ${offerId}::uuid
          AND (status = 'converted' OR (status = 'active' AND expires_at > ${now}::timestamptz))`;
      const used = usedRows[0]?.used ?? 0;
      if (used > limitRow.per_player_limit)
        return err(playerLimitExceeded(limitRow.per_player_limit));
    }

    // Invariant 2 and the opening time are both re-checked by the database in WHERE (D1).
    const updated = await this.db.$executeRaw`
      UPDATE offer_inventory i SET stock_reserved = i.stock_reserved + ${qty}
      FROM offers o
      WHERE o.id = i.offer_id AND i.offer_id = ${offerId}::uuid
        AND o.opens_at <= ${now}::timestamptz
        AND i.stock_reserved + i.stock_sold + ${qty} <= i.stock_total`;
    if (updated === 0) {
      const cause = await this.db.$queryRaw<OpensAtRow[]>`
        SELECT opens_at FROM offers WHERE id = ${offerId}::uuid`;
      const opensAt = cause[0]?.opens_at;
      return err(
        opensAt !== undefined && opensAt.getTime() > now.getTime() ? offerNotOpen() : soldOut(),
      );
    }

    return ok({
      id: reservationId,
      offerId,
      playerId,
      qty,
      status: 'active',
      expiresAt,
      createdAt: now,
    });
  }

  async releaseExpired(now: Date, offerId?: string): Promise<number> {
    const offerFilter =
      offerId === undefined ? Prisma.empty : Prisma.sql`AND offer_id = ${offerId}::uuid`;
    // The decrement re-checks its own precondition in WHERE; `expected` is how many offers had
    // expired rows, so a short RETURNING means a counter disagreed with the rows (invariant breach).
    const rows = await this.db.$queryRaw<ReleasedRow[]>`
      WITH exp AS (
        UPDATE reservations SET status = 'expired'
        WHERE status = 'active' AND expires_at <= ${now}::timestamptz ${offerFilter}
        RETURNING offer_id, qty
      ), agg AS (
        SELECT offer_id, SUM(qty)::int AS q FROM exp GROUP BY offer_id
      )
      UPDATE offer_inventory i SET stock_reserved = i.stock_reserved - agg.q
      FROM agg WHERE i.offer_id = agg.offer_id AND i.stock_reserved >= agg.q
      RETURNING agg.q, (SELECT COUNT(*)::int FROM agg) AS expected`;
    const expected = rows[0]?.expected ?? 0;
    if (rows.length !== expected) {
      throw new InvariantViolation(
        `releaseExpired updated ${rows.length} of ${expected} inventory rows`,
      );
    }
    let released = 0;
    for (const row of rows) released += row.q;
    return released;
  }

  findById(id: string): Promise<Reservation | null> {
    return this.db.reservation.findUnique({ where: { id } });
  }

  findLiveByPlayer(playerId: string, now: Date): Promise<readonly Reservation[]> {
    return this.db.reservation.findMany({
      where: { playerId, status: 'active', expiresAt: { gt: now } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }
}

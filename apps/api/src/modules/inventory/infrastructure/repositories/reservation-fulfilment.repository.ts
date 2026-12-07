import { InvariantViolation } from '../../../../shared/core/invariant-violation.js';
import type { Db } from '../../../../shared/db/prisma.client.js';
import type {
  InspectedReservation,
  ReleaseReason,
  ReservationFulfilment,
} from '../../application/index.js';

interface InspectRow {
  id: string;
  player_id: string;
  offer_id: string;
  qty: number;
  status: string;
  expires_at: Date;
  price_minor: number;
  currency: string;
}
interface FlippedRow {
  offer_id: string;
  qty: number;
}

// Runs inside the caller's (checkout's) transaction: reservations first, then offer_inventory.
export class PrismaReservationFulfilment implements ReservationFulfilment {
  constructor(private readonly db: Db) {}

  async lockAndInspect(reservationId: string): Promise<InspectedReservation | null> {
    const rows = await this.db.$queryRaw<InspectRow[]>`
      SELECT r.id, r.player_id, r.offer_id, r.qty, r.status, r.expires_at, o.price_minor, o.currency
      FROM reservations r JOIN offers o ON o.id = r.offer_id
      WHERE r.id = ${reservationId}::uuid FOR UPDATE OF r`;
    const row = rows[0];
    if (row === undefined) return null;
    return {
      id: row.id,
      playerId: row.player_id,
      offerId: row.offer_id,
      qty: row.qty,
      status: row.status,
      expiresAt: row.expires_at,
      priceMinor: row.price_minor,
      currency: row.currency,
    };
  }

  async convert(reservationId: string, now: Date): Promise<boolean> {
    const flipped = await this.db.$queryRaw<FlippedRow[]>`
      UPDATE reservations SET status = 'converted'
      WHERE id = ${reservationId}::uuid AND status = 'active' AND expires_at > ${now}::timestamptz
      RETURNING offer_id, qty`;
    const row = flipped[0];
    if (row === undefined) return false;
    const sold = await this.db.$executeRaw`
      UPDATE offer_inventory SET stock_reserved = stock_reserved - ${row.qty}, stock_sold = stock_sold + ${row.qty}
      WHERE offer_id = ${row.offer_id}::uuid AND stock_reserved >= ${row.qty}`;
    if (sold !== 1)
      throw new InvariantViolation(
        `converting reservation ${reservationId} found no reserved units`,
      );
    return true;
  }

  async release(reservationId: string, _now: Date, reason: ReleaseReason): Promise<boolean> {
    const flipped = await this.db.$queryRaw<FlippedRow[]>`
      UPDATE reservations SET status = ${reason}::"ReservationStatus"
      WHERE id = ${reservationId}::uuid AND status = 'active'
      RETURNING offer_id, qty`;
    const row = flipped[0];
    if (row === undefined) return false;
    const returned = await this.db.$executeRaw`
      UPDATE offer_inventory SET stock_reserved = stock_reserved - ${row.qty}
      WHERE offer_id = ${row.offer_id}::uuid AND stock_reserved >= ${row.qty}`;
    if (returned !== 1)
      throw new InvariantViolation(
        `releasing reservation ${reservationId} found no reserved units`,
      );
    return true;
  }
}

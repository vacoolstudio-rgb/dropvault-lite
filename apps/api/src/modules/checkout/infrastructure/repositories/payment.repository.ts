import type { PaymentStatus } from '@dropvault/contracts';

import type { Db } from '../../../../shared/db/prisma.client.js';
import { Payment, type PaymentRepository } from '../../domain/index.js';

interface PaymentRow {
  id: string;
  reservation_id: string;
  player_id: string;
  offer_id: string;
  qty: number;
  amount_minor: number;
  currency: string;
  status: PaymentStatus;
  created_at: Date;
  updated_at: Date;
}

const toPayment = (row: PaymentRow): Payment =>
  new Payment({
    id: row.id,
    reservationId: row.reservation_id,
    playerId: row.player_id,
    offerId: row.offer_id,
    qty: row.qty,
    amountMinor: row.amount_minor,
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

export class PrismaPaymentRepository implements PaymentRepository {
  constructor(private readonly db: Db) {}

  async lockById(id: string): Promise<Payment | null> {
    const rows = await this.db.$queryRaw<PaymentRow[]>`
      SELECT id, reservation_id, player_id, offer_id, qty, amount_minor, currency, status, created_at, updated_at
      FROM payments WHERE id = ${id}::uuid FOR UPDATE`;
    const row = rows[0];
    return row === undefined ? null : toPayment(row);
  }

  async lockByReservation(reservationId: string): Promise<Payment | null> {
    const rows = await this.db.$queryRaw<PaymentRow[]>`
      SELECT id, reservation_id, player_id, offer_id, qty, amount_minor, currency, status, created_at, updated_at
      FROM payments WHERE reservation_id = ${reservationId}::uuid FOR UPDATE`;
    const row = rows[0];
    return row === undefined ? null : toPayment(row);
  }

  // A unique violation here is an invariant breach (the caller re-checked under the reservation
  // lock), so it propagates as an error instead of being swallowed.
  async insert(payment: Payment): Promise<void> {
    await this.db.$executeRaw`
      INSERT INTO payments (id, reservation_id, player_id, offer_id, qty, amount_minor, currency, status, created_at, updated_at)
      VALUES (${payment.id}::uuid, ${payment.reservationId}::uuid, ${payment.playerId}::uuid, ${payment.offerId}::uuid,
              ${payment.qty}, ${payment.amountMinor}, ${payment.currency}, ${payment.status}::"PaymentStatus",
              ${payment.createdAt}::timestamptz, ${payment.updatedAt}::timestamptz)`;
  }

  async save(payment: Payment): Promise<void> {
    await this.db.$executeRaw`
      UPDATE payments SET status = ${payment.status}::"PaymentStatus", updated_at = ${payment.updatedAt}::timestamptz
      WHERE id = ${payment.id}::uuid`;
  }

  async findById(id: string): Promise<Payment | null> {
    const row = await this.db.payment.findUnique({ where: { id } });
    return row === null ? null : new Payment(row);
  }
}

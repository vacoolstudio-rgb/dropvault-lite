import type { PaymentStatus, WebhookOutcome, WebhookResult } from '@dropvault/contracts';

import { err, ok, type Result } from '../../../../shared/core/result.js';
import { PG_UNIQUE_VIOLATION, pgErrorCode } from '../../../../shared/db/pg-error.js';
import type { Db } from '../../../../shared/db/prisma.client.js';
import {
  type ApplyWebhookCommand,
  type CheckoutError,
  type CreatePaymentCommand,
  type Payment,
  type PaymentRepository,
  paymentNotFound,
  reservationNotActive,
  reservationNotFound,
} from '../../domain/index.js';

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
}
interface ReservationRow {
  id: string;
  player_id: string;
  offer_id: string;
  qty: number;
  status: string;
  expires_at: Date;
  price_minor: number;
  currency: string;
}
interface InboxRow {
  outcome: WebhookOutcome | null;
}

const toPayment = (row: PaymentRow): Payment => ({
  id: row.id,
  reservationId: row.reservation_id,
  playerId: row.player_id,
  offerId: row.offer_id,
  qty: row.qty,
  amountMinor: row.amount_minor,
  currency: row.currency,
  status: row.status,
  orderId: null,
  createdAt: row.created_at,
});

export class PrismaPaymentRepository implements PaymentRepository {
  constructor(private readonly db: Db) {}

  private async lockPaymentByReservation(reservationId: string): Promise<PaymentRow | undefined> {
    const rows = await this.db.$queryRaw<PaymentRow[]>`
      SELECT id, reservation_id, player_id, offer_id, qty, amount_minor, currency, status, created_at
      FROM payments WHERE reservation_id = ${reservationId}::uuid FOR UPDATE`;
    return rows[0];
  }

  private async applyEffects(
    payment: PaymentRow,
    status: ApplyWebhookCommand['status'],
    orderId: string,
    now: Date,
  ): Promise<WebhookOutcome> {
    if (payment.status !== 'pending') return 'ignored';
    if (status === 'failed') {
      await this.releaseReservation(payment, 'cancelled');
      await this.setPaymentStatus(payment.id, 'failed', now);
      return 'failed';
    }
    const converted = await this.db.$executeRaw`
      UPDATE reservations SET status = 'converted'
      WHERE id = ${payment.reservation_id}::uuid AND status = 'active' AND expires_at > ${now}::timestamptz`;
    if (converted === 0) {
      // Late success (D3): the window is over, the units are or were released, nobody gets goods.
      await this.releaseReservation(payment, 'expired');
      await this.setPaymentStatus(payment.id, 'refund_required', now);
      return 'refund_required';
    }
    const sold = await this.db.$executeRaw`
      UPDATE offer_inventory SET stock_reserved = stock_reserved - ${payment.qty}, stock_sold = stock_sold + ${payment.qty}
      WHERE offer_id = ${payment.offer_id}::uuid AND stock_reserved >= ${payment.qty}`;
    if (sold !== 1)
      throw new Error(
        `invariant: converting reservation ${payment.reservation_id} found no reserved units`,
      );
    await this.db.$executeRaw`
      INSERT INTO orders (id, payment_id, player_id, offer_id, qty, amount_minor, currency, created_at)
      VALUES (${orderId}::uuid, ${payment.id}::uuid, ${payment.player_id}::uuid, ${payment.offer_id}::uuid,
              ${payment.qty}, ${payment.amount_minor}, ${payment.currency}, ${now}::timestamptz)`;
    await this.setPaymentStatus(payment.id, 'succeeded', now);
    return 'order_created';
  }

  // Flips a still-active reservation and gives its units back; a no-op if the sweeper got there first.
  private async releaseReservation(
    payment: PaymentRow,
    to: 'cancelled' | 'expired',
  ): Promise<void> {
    const flipped = await this.db.$executeRaw`
      UPDATE reservations SET status = ${to}::"ReservationStatus"
      WHERE id = ${payment.reservation_id}::uuid AND status = 'active'`;
    if (flipped === 1) {
      await this.db.$executeRaw`
        UPDATE offer_inventory SET stock_reserved = stock_reserved - ${payment.qty}
        WHERE offer_id = ${payment.offer_id}::uuid AND stock_reserved >= ${payment.qty}`;
    }
  }

  private async setPaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    now: Date,
  ): Promise<void> {
    await this.db.$executeRaw`
      UPDATE payments SET status = ${status}::"PaymentStatus", updated_at = ${now}::timestamptz
      WHERE id = ${paymentId}::uuid`;
  }

  async createForReservation(
    command: CreatePaymentCommand,
  ): Promise<Result<Payment, CheckoutError>> {
    const { paymentId, reservationId, playerId, now } = command;

    // Lock order: payments first (an existing one is returned as is), then the reservation.
    const existing = await this.lockPaymentByReservation(reservationId);
    if (existing !== undefined) {
      return existing.player_id === playerId ? ok(toPayment(existing)) : err(reservationNotFound());
    }
    const reservations = await this.db.$queryRaw<ReservationRow[]>`
      SELECT r.id, r.player_id, r.offer_id, r.qty, r.status, r.expires_at, o.price_minor, o.currency
      FROM reservations r JOIN offers o ON o.id = r.offer_id
      WHERE r.id = ${reservationId}::uuid FOR UPDATE OF r`;
    const reservation = reservations[0];
    if (reservation?.player_id !== playerId) return err(reservationNotFound());
    if (reservation.status !== 'active' || reservation.expires_at.getTime() <= now.getTime()) {
      return err(reservationNotActive());
    }

    const amountMinor = reservation.qty * reservation.price_minor;
    try {
      await this.db.$executeRaw`
        INSERT INTO payments (id, reservation_id, player_id, offer_id, qty, amount_minor, currency, status, created_at, updated_at)
        VALUES (${paymentId}::uuid, ${reservationId}::uuid, ${playerId}::uuid, ${reservation.offer_id}::uuid,
                ${reservation.qty}, ${amountMinor}, ${reservation.currency}, 'pending', ${now}::timestamptz, ${now}::timestamptz)`;
    } catch (error: unknown) {
      if (pgErrorCode(error) !== PG_UNIQUE_VIOLATION) throw error;
      // Lost the race against a concurrent first call: the committed row is the payment.
      const winner = await this.lockPaymentByReservation(reservationId);
      return winner === undefined ? err(reservationNotFound()) : ok(toPayment(winner));
    }
    return ok({
      id: paymentId,
      reservationId,
      playerId,
      offerId: reservation.offer_id,
      qty: reservation.qty,
      amountMinor,
      currency: reservation.currency,
      status: 'pending',
      orderId: null,
      createdAt: now,
    });
  }

  // D3, in this order: payment FOR UPDATE -> inbox ON CONFLICT -> effects -> outcome.
  async applyWebhook(command: ApplyWebhookCommand): Promise<Result<WebhookResult, CheckoutError>> {
    const { eventId, paymentId, status, orderId, now } = command;
    const payments = await this.db.$queryRaw<PaymentRow[]>`
      SELECT id, reservation_id, player_id, offer_id, qty, amount_minor, currency, status, created_at
      FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
    const payment = payments[0];
    if (payment === undefined) return err(paymentNotFound());

    const inserted = await this.db.$executeRaw`
      INSERT INTO webhook_inbox (event_id, payment_id, status, received_at)
      VALUES (${eventId}, ${paymentId}::uuid, ${status}, ${now}::timestamptz)
      ON CONFLICT (event_id) DO NOTHING`;
    if (inserted === 0) {
      const rows = await this.db.$queryRaw<InboxRow[]>`
        SELECT outcome FROM webhook_inbox WHERE event_id = ${eventId}`;
      return ok({ outcome: rows[0]?.outcome ?? 'ignored', duplicate: true });
    }

    const outcome = await this.applyEffects(payment, status, orderId, now);
    await this.db.$executeRaw`
      UPDATE webhook_inbox SET outcome = ${outcome} WHERE event_id = ${eventId}`;
    return ok({ outcome, duplicate: false });
  }

  async findById(id: string): Promise<Payment | null> {
    const row = await this.db.payment.findUnique({
      where: { id },
      include: { order: { select: { id: true } } },
    });
    if (row === null) return null;
    return {
      id: row.id,
      reservationId: row.reservationId,
      playerId: row.playerId,
      offerId: row.offerId,
      qty: row.qty,
      amountMinor: row.amountMinor,
      currency: row.currency,
      status: row.status,
      orderId: row.order?.id ?? null,
      createdAt: row.createdAt,
    };
  }
}

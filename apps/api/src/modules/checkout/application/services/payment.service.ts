import type { Clock } from '../../../../shared/core/clock.interface.js';
import type { IdGenerator } from '../../../../shared/core/id-generator.interface.js';
import type { Logger } from '../../../../shared/core/logger.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CheckoutError,
  type Order,
  type OrderRepository,
  Payment,
  type PaymentRepository,
  paymentNotFound,
  reservationNotActive,
  reservationNotFound,
} from '../../domain/index.js';
import type { UnitOfWork } from '../interfaces/unit-of-work.interface.js';

export interface PaymentServiceDependencies {
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly uow: UnitOfWork;
  readonly payments: PaymentRepository;
  readonly orders: OrderRepository;
  readonly logger: Logger;
}

export interface PaymentCreation {
  readonly payment: Payment;
  // false when an existing payment for the reservation was returned (idempotent repeat)
  readonly created: boolean;
}

export interface PaymentWithOrder {
  readonly payment: Payment;
  readonly order: Order | null;
}

export class PaymentService {
  constructor(private readonly deps: PaymentServiceDependencies) {}

  // One payment per reservation; a repeated or concurrent call returns the existing one (R9).
  // Lock order: payments (by reservation) -> reservations -> payments again. The second look
  // after the reservation lock is what makes two parallel clicks converge on one row.
  async create(
    playerId: string,
    reservationId: string,
  ): Promise<Result<PaymentCreation, CheckoutError>> {
    const now = this.deps.clock.now();
    const result = await this.deps.uow.run<PaymentCreation, CheckoutError>(async (tx) => {
      const existing = await tx.payments.lockByReservation(reservationId);
      if (existing !== null)
        return existing.playerId === playerId
          ? ok({ payment: existing, created: false })
          : err(reservationNotFound());

      const reservation = await tx.fulfilment.lockAndInspect(reservationId);
      if (reservation?.playerId !== playerId) return err(reservationNotFound());
      if (reservation.status !== 'active' || reservation.expiresAt.getTime() <= now.getTime()) {
        return err(reservationNotActive());
      }

      const raced = await tx.payments.lockByReservation(reservationId);
      if (raced !== null) return ok({ payment: raced, created: false });

      const payment = Payment.pending({
        id: this.deps.ids.next(),
        reservationId,
        playerId,
        offerId: reservation.offerId,
        qty: reservation.qty,
        amountMinor: reservation.qty * reservation.priceMinor,
        currency: reservation.currency,
        createdAt: now,
      });
      await tx.payments.insert(payment);
      return ok({ payment, created: true });
    });
    if (result.ok) {
      this.deps.logger.info('payment.created', {
        paymentId: result.value.payment.id,
        reservationId,
        created: result.value.created,
      });
    }
    return result;
  }

  // Another player's payment is reported as missing (R17).
  async getOwned(
    playerId: string,
    paymentId: string,
  ): Promise<Result<PaymentWithOrder, CheckoutError>> {
    const payment = await this.deps.payments.findById(paymentId);
    if (payment?.playerId !== playerId) return err(paymentNotFound());
    const order = await this.deps.orders.findByPaymentId(payment.id);
    return ok({ payment, order });
  }
}

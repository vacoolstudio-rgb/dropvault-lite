import type { PaymentStatus } from '@dropvault/contracts';

import { err, ok, type Result } from '../../../../shared/core/result.js';
import { type CheckoutError, paymentNotPending } from '../checkout.errors.js';

export interface PaymentProps {
  readonly id: string;
  readonly reservationId: string;
  readonly playerId: string;
  readonly offerId: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

// Immutable: every transition returns a new Payment; only a pending payment may move (D3).
export class Payment {
  static pending(props: Omit<PaymentProps, 'status' | 'updatedAt'>): Payment {
    return new Payment({ ...props, status: 'pending', updatedAt: props.createdAt });
  }

  readonly id: string;
  readonly reservationId: string;
  readonly playerId: string;
  readonly offerId: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: PaymentProps) {
    this.id = props.id;
    this.reservationId = props.reservationId;
    this.playerId = props.playerId;
    this.offerId = props.offerId;
    this.qty = props.qty;
    this.amountMinor = props.amountMinor;
    this.currency = props.currency;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  private transition(status: PaymentStatus, now: Date): Result<Payment, CheckoutError> {
    return this.status === 'pending'
      ? ok(
          new Payment({
            id: this.id,
            reservationId: this.reservationId,
            playerId: this.playerId,
            offerId: this.offerId,
            qty: this.qty,
            amountMinor: this.amountMinor,
            currency: this.currency,
            status,
            createdAt: this.createdAt,
            updatedAt: now,
          }),
        )
      : err(paymentNotPending(this.status));
  }

  succeed(now: Date): Result<Payment, CheckoutError> {
    return this.transition('succeeded', now);
  }

  fail(now: Date): Result<Payment, CheckoutError> {
    return this.transition('failed', now);
  }

  requireRefund(now: Date): Result<Payment, CheckoutError> {
    return this.transition('refund_required', now);
  }
}

import type { Payment } from './payment.entity.js';

export interface OrderProps {
  readonly id: string;
  readonly paymentId: string;
  readonly playerId: string;
  readonly offerId: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly createdAt: Date;
}

export class Order {
  // The only way an order comes into being: a paid, converted reservation (invariant 3).
  static paid(payment: Payment, id: string, now: Date): Order {
    return new Order({
      id,
      paymentId: payment.id,
      playerId: payment.playerId,
      offerId: payment.offerId,
      qty: payment.qty,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      createdAt: now,
    });
  }

  readonly id: string;
  readonly paymentId: string;
  readonly playerId: string;
  readonly offerId: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly createdAt: Date;

  constructor(props: OrderProps) {
    this.id = props.id;
    this.paymentId = props.paymentId;
    this.playerId = props.playerId;
    this.offerId = props.offerId;
    this.qty = props.qty;
    this.amountMinor = props.amountMinor;
    this.currency = props.currency;
    this.createdAt = props.createdAt;
  }
}

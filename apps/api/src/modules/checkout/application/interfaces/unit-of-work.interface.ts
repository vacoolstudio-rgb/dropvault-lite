import type { Result } from '../../../../shared/core/result.js';
import type {
  OrderRepository,
  PaymentRepository,
  WebhookInboxRepository,
} from '../../domain/index.js';

import type { ReservationFulfilment } from './reservation-fulfilment.interface.js';

// What a transaction hands to the checkout use cases (lock order: payments -> reservations ->
// offer_inventory is kept by calling payments before fulfilment).
export interface CheckoutTx {
  readonly payments: PaymentRepository;
  readonly inbox: WebhookInboxRepository;
  readonly orders: OrderRepository;
  readonly fulfilment: ReservationFulfilment;
}

export interface UnitOfWork {
  run<T, E>(work: (tx: CheckoutTx) => Promise<Result<T, E>>): Promise<Result<T, E>>;
}

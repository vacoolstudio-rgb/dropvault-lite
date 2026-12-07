import type { PaymentView } from '@dropvault/contracts';

import type { Order, Payment } from '../../domain/index.js';

export const toPaymentView = (payment: Payment, order: Order | null): PaymentView => ({
  id: payment.id,
  reservationId: payment.reservationId,
  offerId: payment.offerId,
  qty: payment.qty,
  amountMinor: payment.amountMinor,
  currency: payment.currency,
  status: payment.status,
  ...(order !== null && { orderId: order.id }),
  createdAt: payment.createdAt.toISOString(),
});

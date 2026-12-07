import type { PaymentView } from '@dropvault/contracts';

import type { Payment } from '../../domain/index.js';

export const toPaymentView = (payment: Payment): PaymentView => ({
  id: payment.id,
  reservationId: payment.reservationId,
  offerId: payment.offerId,
  qty: payment.qty,
  amountMinor: payment.amountMinor,
  currency: payment.currency,
  status: payment.status,
  ...(payment.orderId !== null && { orderId: payment.orderId }),
  createdAt: payment.createdAt.toISOString(),
});

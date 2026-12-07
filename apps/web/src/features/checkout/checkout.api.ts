import {
  type PaymentRequest,
  type PaymentView,
  paymentViewSchema,
  type SettleBody,
  type SettleResult,
  settleResultSchema,
} from '@dropvault/contracts';

import { api } from '../../shared/api/api.js';

export const checkoutApi = api.injectEndpoints({
  endpoints: (build) => ({
    createPayment: build.mutation<PaymentView, PaymentRequest>({
      query: (body) => ({ url: 'payments', method: 'POST', body }),
      extraOptions: { schema: paymentViewSchema },
      invalidatesTags: ['Purchases'],
    }),
    payment: build.query<PaymentView, string>({
      query: (id) => `payments/${id}`,
      extraOptions: { schema: paymentViewSchema },
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, id) => [{ type: 'Payment', id }],
    }),
    // The mock provider: it delivers the webhook, which is what actually changes the payment.
    settle: build.mutation<SettleResult, SettleBody>({
      query: (body) => ({ url: 'mock-provider/settle', method: 'POST', body }),
      extraOptions: { schema: settleResultSchema },
      // the offer id is not in the request; invalidating the whole Offer type is the honest option
      invalidatesTags: (_result, _error, body) => [
        { type: 'Payment', id: body.paymentId },
        'Purchases',
        'AdminOrders',
        'Offer',
        // the paid reservation is converted: the offer page must stop showing Reserved / Pay now
        'Reservation',
      ],
    }),
  }),
});

export const { useCreatePaymentMutation, usePaymentQuery, useSettleMutation } = checkoutApi;

const FAST_POLL_MS = 1000;
const SLOW_POLL_MS = 5000;
const FAST_POLL_WINDOW_MS = 2 * 60_000;

// Polling interval derived from the cached status: once a second for the first two minutes of a
// pending payment, every five seconds after that, never once the status is terminal.
export const paymentPollMs = (
  status: PaymentView['status'] | undefined,
  pendingForMs = 0,
): number => {
  if (status !== 'pending') return 0;
  return pendingForMs > FAST_POLL_WINDOW_MS ? SLOW_POLL_MS : FAST_POLL_MS;
};

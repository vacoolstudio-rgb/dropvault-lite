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
      ],
    }),
  }),
});

export const { useCreatePaymentMutation, usePaymentQuery, useSettleMutation } = checkoutApi;

// Polling interval derived from the cached status: once a second while pending, never afterwards.
export const paymentPollMs = (status: PaymentView['status'] | undefined): number =>
  status === 'pending' ? 1000 : 0;

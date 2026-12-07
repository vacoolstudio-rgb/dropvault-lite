import { type PurchaseList, purchaseListSchema } from '@dropvault/contracts';

import { api } from '../../shared/api/api.js';

export const ordersApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    purchases: build.query<PurchaseList, void>({
      query: () => 'me/purchases',
      extraOptions: { schema: purchaseListSchema },
      keepUnusedDataFor: 30,
      providesTags: ['Purchases'],
    }),
  }),
});

export const { usePurchasesQuery } = ordersApi;

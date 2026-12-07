import {
  type AdminOrderList,
  adminOrderListSchema,
  type OfferDraft,
  type OfferView,
  offerViewSchema,
  type PaginationQuery,
} from '@dropvault/contracts';

import { api } from '../../shared/api/api.js';

export const adminApi = api.injectEndpoints({
  endpoints: (build) => ({
    createOffer: build.mutation<OfferView, OfferDraft>({
      query: (body) => ({ url: 'admin/offers', method: 'POST', body }),
      extraOptions: { schema: offerViewSchema },
      invalidatesTags: ['Offers'],
    }),
    adminOrders: build.query<AdminOrderList, PaginationQuery>({
      query: (params) => ({ url: 'admin/orders', params }),
      extraOptions: { schema: adminOrderListSchema },
      keepUnusedDataFor: 30,
      providesTags: ['AdminOrders'],
    }),
  }),
});

export const { useCreateOfferMutation, useAdminOrdersQuery } = adminApi;

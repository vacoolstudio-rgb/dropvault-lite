import { createApi } from '@reduxjs/toolkit/query/react';

import { baseQuery } from './base-query.js';

export const PRIVATE_TAGS = ['Session', 'Reservations', 'Payment', 'Purchases', 'Orders'] as const;
export const TAG_TYPES = ['Games', 'Offers', 'Offer', ...PRIVATE_TAGS] as const;
export type TagType = (typeof TAG_TYPES)[number];

// The one createApi; features inject their endpoints into it.
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: TAG_TYPES,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});

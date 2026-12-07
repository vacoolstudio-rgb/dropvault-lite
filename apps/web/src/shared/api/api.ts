import { createApi } from '@reduxjs/toolkit/query/react';

import { baseQuery } from './base-query.js';

// Dropped on 401, login and logout: nothing of the previous session lingers. `Session` is NOT in
// this list: the `me` query provides it, and invalidating it from a 401 handler would make `me`
// refetch, get 401 again and loop (the auth/me storm found in the live run before commit 11).
export const PRIVATE_DATA_TAGS = ['Reservation', 'Payment', 'Purchases', 'AdminOrders'] as const;
export const TAG_TYPES = ['Session', 'Games', 'Offers', 'Offer', ...PRIVATE_DATA_TAGS] as const;
export type TagType = (typeof TAG_TYPES)[number];

// The one createApi; features inject their endpoints into it with their contract schema.
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: TAG_TYPES,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});

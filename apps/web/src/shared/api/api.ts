import { createApi } from '@reduxjs/toolkit/query/react';

import { baseQuery } from './base-query.js';

// Dropped on 401, login and logout: nothing of the previous session lingers.
export const PRIVATE_TAGS = [
  'Session',
  'Reservation',
  'Payment',
  'Purchases',
  'AdminOrders',
] as const;
export const TAG_TYPES = ['Games', 'Offers', 'Offer', ...PRIVATE_TAGS] as const;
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

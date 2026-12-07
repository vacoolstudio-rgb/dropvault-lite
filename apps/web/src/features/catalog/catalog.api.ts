import {
  type GameList,
  gameListSchema,
  type OfferList,
  offerListSchema,
  type OfferView,
  offerViewSchema,
} from '@dropvault/contracts';

import { api } from '../../shared/api/api.js';

import type { OfferQueryArgs } from './offers-filter.js';

export const catalogApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    games: build.query<GameList, void>({
      query: () => 'games',
      extraOptions: { schema: gameListSchema },
      keepUnusedDataFor: 600,
      providesTags: ['Games'],
    }),
    offers: build.query<OfferList, OfferQueryArgs>({
      query: (params) => ({ url: 'offers', params }),
      extraOptions: { schema: offerListSchema },
      keepUnusedDataFor: 60,
      providesTags: (result) => [
        'Offers',
        ...(result?.items.map((offer) => ({ type: 'Offer' as const, id: offer.id })) ?? []),
      ],
    }),
    offer: build.query<OfferView, string>({
      query: (id) => `offers/${id}`,
      extraOptions: { schema: offerViewSchema },
      keepUnusedDataFor: 60,
      providesTags: (_result, _error, id) => [{ type: 'Offer', id }],
    }),
  }),
});

export const { useGamesQuery, useOffersQuery, useOfferQuery } = catalogApi;

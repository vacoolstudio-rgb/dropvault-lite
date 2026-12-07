import type { GameList, OfferList, OfferView } from '@dropvault/contracts';

import { api } from '../../shared/api/api.js';

import type { OfferQueryArgs } from './filters-codec.js';

export const catalogApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    games: build.query<GameList, void>({
      query: () => 'games',
      providesTags: ['Games'],
    }),
    offers: build.query<OfferList, OfferQueryArgs>({
      query: (params) => ({ url: 'offers', params }),
      providesTags: (result) => [
        'Offers',
        ...(result?.items.map((offer) => ({ type: 'Offer' as const, id: offer.id })) ?? []),
      ],
    }),
    offer: build.query<OfferView, string>({
      query: (id) => `offers/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Offer', id }],
    }),
  }),
});

export const { useGamesQuery, useOffersQuery, useOfferQuery } = catalogApi;

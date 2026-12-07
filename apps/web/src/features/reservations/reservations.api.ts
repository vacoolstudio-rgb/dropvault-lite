import {
  type ReservationList,
  reservationListSchema,
  type ReservationView,
  reservationViewSchema,
  type ReserveBody,
} from '@dropvault/contracts';

import { api } from '../../shared/api/api.js';

export const reservationsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    myReservations: build.query<ReservationList, void>({
      query: () => 'me/reservations',
      extraOptions: { schema: reservationListSchema },
      keepUnusedDataFor: 30,
      providesTags: ['Reservation'],
    }),
    reserve: build.mutation<ReservationView, ReserveBody>({
      query: (body) => ({ url: 'reservations', method: 'POST', body }),
      extraOptions: { schema: reservationViewSchema },
      // a reservation changes this offer's availability and the player's live reservations
      invalidatesTags: (_result, _error, body) => [
        { type: 'Offer', id: body.offerId },
        'Reservation',
      ],
    }),
  }),
});

export const { useMyReservationsQuery, useReserveMutation } = reservationsApi;

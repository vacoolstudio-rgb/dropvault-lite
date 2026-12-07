import { type LoginBody, type SessionResponse, sessionResponseSchema } from '@dropvault/contracts';
import { z } from 'zod';

import { api, PRIVATE_DATA_TAGS } from '../../shared/api/api.js';

export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    me: build.query<SessionResponse, void>({
      query: () => 'auth/me',
      extraOptions: { schema: sessionResponseSchema },
      keepUnusedDataFor: 30,
      // a rejected `me` must not provide Session, or any invalidation would refetch it in a loop
      providesTags: (result) => (result === undefined ? [] : ['Session']),
    }),
    login: build.mutation<SessionResponse, LoginBody>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
      extraOptions: { schema: sessionResponseSchema },
      // the session slice follows login/logout through matchFulfilled; Session itself is not invalidated
      invalidatesTags: [...PRIVATE_DATA_TAGS],
    }),
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    logout: build.mutation<void, void>({
      query: () => ({ url: 'auth/logout', method: 'POST' }),
      extraOptions: { schema: z.undefined() },
      invalidatesTags: [...PRIVATE_DATA_TAGS],
    }),
  }),
});

export const { useMeQuery, useLoginMutation, useLogoutMutation } = authApi;

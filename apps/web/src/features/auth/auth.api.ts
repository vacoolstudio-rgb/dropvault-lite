import { type LoginBody, type SessionResponse, sessionResponseSchema } from '@dropvault/contracts';
import { z } from 'zod';

import { api, PRIVATE_TAGS } from '../../shared/api/api.js';

export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    me: build.query<SessionResponse, void>({
      query: () => 'auth/me',
      extraOptions: { schema: sessionResponseSchema },
      providesTags: ['Session'],
    }),
    login: build.mutation<SessionResponse, LoginBody>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
      extraOptions: { schema: sessionResponseSchema },
      invalidatesTags: [...PRIVATE_TAGS],
    }),
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    logout: build.mutation<void, void>({
      query: () => ({ url: 'auth/logout', method: 'POST' }),
      extraOptions: { schema: z.undefined() },
      invalidatesTags: [...PRIVATE_TAGS],
    }),
  }),
});

export const { useMeQuery, useLoginMutation, useLogoutMutation } = authApi;

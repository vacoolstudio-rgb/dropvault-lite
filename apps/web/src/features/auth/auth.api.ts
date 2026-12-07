import type { LoginBody, SessionResponse } from '@dropvault/contracts';

import { api, PRIVATE_TAGS } from '../../shared/api/api.js';

export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    me: build.query<SessionResponse, void>({
      query: () => 'auth/me',
      providesTags: ['Session'],
    }),
    login: build.mutation<SessionResponse, LoginBody>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
      invalidatesTags: [...PRIVATE_TAGS],
    }),
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    logout: build.mutation<void, void>({
      query: () => ({ url: 'auth/logout', method: 'POST' }),
      invalidatesTags: [...PRIVATE_TAGS],
    }),
  }),
});

export const { useMeQuery, useLoginMutation, useLogoutMutation } = authApi;

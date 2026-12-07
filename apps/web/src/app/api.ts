import type { HealthResponse } from '@dropvault/contracts';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

// The only way server data enters the SPA (CLAUDE.md §7).
export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  endpoints: (build) => ({
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- RTK Query's contract for "no argument" is void
    getHealth: build.query<HealthResponse, void>({ query: () => 'health' }),
  }),
});

export const { useGetHealthQuery } = api;

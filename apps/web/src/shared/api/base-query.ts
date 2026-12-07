import {
  type BaseQueryFn,
  type FetchArgs,
  fetchBaseQuery,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query';

import { syncServerTime } from '../time/server-clock.js';

import { toApiError } from './api-error.js';
import { sessionExpired } from './session-events.js';

const SERVER_TIME_HEADER = 'x-server-time';

const rawBaseQuery = fetchBaseQuery({ baseUrl: '/api', credentials: 'same-origin' });

// Every response feeds the server clock; a 401 ends the session everywhere (CLAUDE.md §7).
export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  syncServerTime(result.meta?.response?.headers.get(SERVER_TIME_HEADER));
  if (result.error !== undefined && toApiError(result.error).code === 'UNAUTHORIZED') {
    api.dispatch(sessionExpired());
  }
  return result;
};

import { SERVER_TIME_HEADER } from '@dropvault/contracts';
import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  FetchBaseQueryMeta,
} from '@reduxjs/toolkit/query';
import { fetchBaseQuery, retry } from '@reduxjs/toolkit/query';
import type { z } from 'zod';

import { syncServerTime } from '../time/server-clock.js';

import { requestFailure, toRequestFailure } from './api-error.js';
import { sessionExpired } from './session-events.js';

// Relative in the browser; absolute in node so the unit tests can stub fetch.
const BASE_URL = 'location' in globalThis ? '/api' : 'http://localhost/api';
const ME_URL = 'auth/me';
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const MAX_RETRIES = 2;

// Every endpoint names the contract schema its response must satisfy.
export interface SchemaExtraOptions {
  readonly schema?: z.ZodType;
}

const rawBaseQuery = fetchBaseQuery({ baseUrl: BASE_URL, credentials: 'same-origin' });

// Reads the session slice without importing it (the slice imports the api, not the other way).
const hasSignedInPlayer = (state: unknown): boolean =>
  typeof state === 'object' &&
  state !== null &&
  'session' in state &&
  typeof state.session === 'object' &&
  state.session !== null &&
  'player' in state.session &&
  state.session.player !== null;

const statusOf = (error: unknown): number | string | undefined => {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined;
  const { status } = error;
  return typeof status === 'number' || typeof status === 'string' ? status : undefined;
};

const isRetryable = (error: unknown): boolean => {
  const status = statusOf(error);
  return (
    status === 'FETCH_ERROR' ||
    status === 'TIMEOUT_ERROR' ||
    (typeof status === 'number' && RETRYABLE_STATUSES.has(status))
  );
};

// Retries only transport failures and gateway errors, at most twice; a 4xx is final.
const retrying = retry(rawBaseQuery, {
  retryCondition: (error, _args, { attempt }) => attempt <= MAX_RETRIES && isRetryable(error),
});

// A 200 whose body is not what the contract promised: shown as a banner, never as a blank page.
const contractMismatch = (
  message: string,
  meta: FetchBaseQueryMeta | undefined,
): { error: FetchBaseQueryError; meta?: FetchBaseQueryMeta } => ({
  error: {
    status: 'CUSTOM_ERROR',
    error: 'CONTRACT_MISMATCH',
    data: requestFailure(200, 'CONTRACT_MISMATCH', message),
  },
  ...(meta !== undefined && { meta }),
});

const success = (
  data: unknown,
  meta: FetchBaseQueryMeta | undefined,
): { data: unknown; meta?: FetchBaseQueryMeta } => ({ data, ...(meta !== undefined && { meta }) });

// One base query (CLAUDE.md §7): cookies travel, X-Server-Time feeds the shared clock, every
// successful body is validated against its contract schema, a 401 ends the session everywhere.
export const baseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError,
  SchemaExtraOptions
> = async (args, api, extraOptions) => {
  const result = await retrying(args, api, {});
  syncServerTime(result.meta?.response?.headers.get(SERVER_TIME_HEADER));
  const url = typeof args === 'string' ? args : args.url;
  if (result.error !== undefined) {
    // auth/me answering 401 is the normal anonymous state, not an expired session; and a session
    // can only expire if the slice currently holds a player. Both guards keep `me` from looping.
    if (
      url !== ME_URL &&
      toRequestFailure(result.error).code === 'UNAUTHORIZED' &&
      hasSignedInPlayer(api.getState())
    ) {
      api.dispatch(sessionExpired());
    }
    return result;
  }
  if (extraOptions.schema === undefined) {
    return contractMismatch(`Endpoint ${url} declares no response schema`, result.meta);
  }
  if (result.meta?.response?.status === 204) return success(undefined, result.meta);
  const parsed = extraOptions.schema.safeParse(result.data);
  return parsed.success
    ? success(parsed.data, result.meta)
    : contractMismatch(`Response of ${url} does not match its contract`, result.meta);
};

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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

// The numeric HTTP status behind an error, looking through PARSING_ERROR (an HTML 502 page from nginx).
export const httpStatusOf = (error: unknown): number | undefined => {
  if (!isRecord(error)) return undefined;
  if (typeof error['status'] === 'number') return error['status'];
  if (error['status'] === 'PARSING_ERROR' && typeof error['originalStatus'] === 'number')
    return error['originalStatus'];
  return undefined;
};

const isTransportFailure = (error: unknown): boolean =>
  isRecord(error) && (error['status'] === 'FETCH_ERROR' || error['status'] === 'TIMEOUT_ERROR');

export const isRetryable = (error: unknown): boolean =>
  isTransportFailure(error) || RETRYABLE_STATUSES.has(httpStatusOf(error) ?? 0);

export const isGet = (args: unknown): boolean => {
  if (typeof args === 'string') return true;
  if (!isRecord(args)) return false;
  const method = args['method'];
  return method === undefined || (typeof method === 'string' && method.toUpperCase() === 'GET');
};

// Only a fresh answer may move the clock: a response served from the browser's HTTP cache (the
// games list is cacheable for a minute) carries an old X-Server-Time and an Age header.
export const shouldSyncClock = (
  headers: { get(name: string): string | null } | undefined,
): boolean => {
  // no headers (undefined) and a cached answer (Age) both fall out here
  if (headers?.get('age') !== null) return false;
  const cacheControl = (headers.get('cache-control') ?? '').toLowerCase();
  return cacheControl.includes('no-cache') || cacheControl.includes('no-store');
};

// Retries only GET, only transport failures and gateway errors, at most twice. A POST is never
// retried: after a timeout the write may have happened (a second drop, a 409 on a real reservation).
const retrying = retry(rawBaseQuery, {
  retryCondition: (error, args, { attempt }) =>
    attempt <= MAX_RETRIES && isGet(args) && isRetryable(error),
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

// One base query (CLAUDE.md §7): cookies travel, fresh responses feed the shared clock, every
// successful body is validated against its contract schema, a 401 ends the session everywhere.
export const baseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError,
  SchemaExtraOptions
> = async (args, api, extraOptions) => {
  const result = await retrying(args, api, {});
  const headers = result.meta?.response?.headers;
  if (shouldSyncClock(headers)) syncServerTime(headers?.get(SERVER_TIME_HEADER));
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

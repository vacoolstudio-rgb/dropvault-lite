import { apiErrorSchema, type ErrorCode, errorCodes } from '@dropvault/contracts';
import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

export type FailureCode = ErrorCode | 'CONTRACT_MISMATCH' | 'NETWORK';

// Every failure the UI sees: the canonical error body parsed, or a client-side code.
export interface RequestFailure {
  readonly status: number;
  readonly code: FailureCode;
  readonly message: string;
}

const KNOWN_CODES: ReadonlySet<string> = new Set([...errorCodes, 'CONTRACT_MISMATCH', 'NETWORK']);
const isFailureCode = (value: string): value is FailureCode => KNOWN_CODES.has(value);

export const requestFailure = (
  status: number,
  code: FailureCode,
  message: string,
): RequestFailure => ({
  status,
  code,
  message,
});

const fromFetchError = (error: FetchBaseQueryError): RequestFailure => {
  if (error.status === 'CUSTOM_ERROR') {
    const parsed = requestFailureSchemaGuard(error.data);
    if (parsed !== undefined) return parsed;
  }
  const canonical = apiErrorSchema.safeParse(error.data);
  const status = typeof error.status === 'number' ? error.status : 0;
  if (canonical.success)
    return requestFailure(status, canonical.data.error.code, canonical.data.error.message);
  if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR')
    return requestFailure(0, 'NETWORK', 'Network error');
  // an HTML error page from the proxy: the status is what matters, not the parse failure
  const effective = error.status === 'PARSING_ERROR' ? error.originalStatus : status;
  return effective >= 500
    ? requestFailure(effective, 'SERVICE_UNAVAILABLE', 'The service is temporarily unavailable')
    : requestFailure(effective, 'INTERNAL', `Request failed (${String(effective)})`);
};

export function toRequestFailure(
  error: FetchBaseQueryError | SerializedError | null | undefined,
): RequestFailure {
  if (error === undefined || error === null) return requestFailure(0, 'INTERNAL', 'Unknown error');
  if ('status' in error) return fromFetchError(error);
  return requestFailure(0, 'INTERNAL', error.message ?? 'Unknown error');
}

const requestFailureSchemaGuard = (value: unknown): RequestFailure | undefined =>
  typeof value === 'object' &&
  value !== null &&
  'status' in value &&
  'code' in value &&
  'message' in value &&
  typeof value.status === 'number' &&
  typeof value.code === 'string' &&
  isFailureCode(value.code) &&
  typeof value.message === 'string'
    ? requestFailure(value.status, value.code, value.message)
    : undefined;

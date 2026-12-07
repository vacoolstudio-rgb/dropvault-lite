import type { DomainError } from '../core/domain-error.js';
import type { Result } from '../core/result.js';

import { ERROR_STATUS } from './error-status.js';
import { HttpError } from './http-error.js';

// The single place where a Result becomes an HTTP status. Controllers never branch on errors.
export function unwrap<T>(result: Result<T, DomainError>): T {
  if (result.ok) return result.value;
  throw new HttpError(ERROR_STATUS[result.error.code], result.error.code, result.error.message);
}

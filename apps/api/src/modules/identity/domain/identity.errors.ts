import { type DomainError, domainError } from '../../../shared/core/domain-error.js';

export type IdentityError = DomainError<'INVALID_CREDENTIALS'>;

// One message for a missing user and a wrong password: no account enumeration.
export const invalidCredentials = (): IdentityError =>
  domainError('INVALID_CREDENTIALS', 'Invalid username or password');

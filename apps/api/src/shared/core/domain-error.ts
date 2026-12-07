import type { ErrorCode } from '@dropvault/contracts';

// What services return in the Err branch. The code is the public contract; the message is for humans.
export interface DomainError<C extends ErrorCode = ErrorCode> {
  readonly code: C;
  readonly message: string;
}

export const domainError = <C extends ErrorCode>(code: C, message: string): DomainError<C> => ({
  code,
  message,
});

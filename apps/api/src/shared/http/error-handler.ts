import type { ApiError, ErrorCode } from '@dropvault/contracts';
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from 'fastify-type-provider-zod';

import { InvariantViolation } from '../core/invariant-violation.js';
import { isDatabaseUnavailable } from '../db/db-availability.js';

import type { App } from './app.types.js';
import { HttpError } from './http-error.js';
import type { SecretMasker } from './secret-mask.js';

const body = (code: ErrorCode, message: string, details?: unknown): ApiError => ({
  error: details === undefined ? { code, message } : { code, message, details },
});

const statusOf = (error: unknown): number =>
  typeof error === 'object' &&
  error !== null &&
  'statusCode' in error &&
  typeof error.statusCode === 'number'
    ? error.statusCode
    : 500;

// What a 5xx log line may carry: never a Prisma meta or a request body, never a secret.
const loggableWith =
  (mask: SecretMasker) =>
  (error: unknown): Record<string, unknown> => {
    if (!(error instanceof Error)) return { name: 'unknown', message: mask(String(error)) };
    const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
    return {
      name: error.name,
      message: mask(error.message),
      ...(error.stack !== undefined && { stack: mask(error.stack) }),
      ...(code !== undefined && { code }),
    };
  };

// 401, 403 and a bad webhook signature are worth a line; other 4xx are the client's business.
const isSecurityEvent = (error: HttpError): boolean =>
  error.status === 401 || error.status === 403 || error.code === 'INVALID_SIGNATURE';

// Fastify's own 4xx (parse errors, limits) become a canonical body with a fixed, safe message.
const CLIENT_ERRORS: Readonly<Record<number, { code: ErrorCode; message: string }>> = {
  400: { code: 'VALIDATION_ERROR', message: 'Malformed request' },
  401: { code: 'UNAUTHORIZED', message: 'Login required' },
  403: { code: 'FORBIDDEN', message: 'Forbidden' },
  404: { code: 'NOT_FOUND', message: 'Not found' },
  413: { code: 'VALIDATION_ERROR', message: 'Payload too large' },
  415: { code: 'VALIDATION_ERROR', message: 'Unsupported media type' },
  429: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, try again later' },
};

// Every error leaves through here with the canonical body (docs/PLAN.md §2).
export function registerErrorHandling(app: App, mask: SecretMasker): void {
  const loggable = loggableWith(mask);

  app.setNotFoundHandler((request, reply) => {
    void reply
      .status(404)
      .send(body('NOT_FOUND', `Route ${request.method} ${request.url} not found`));
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      if (isSecurityEvent(error)) {
        request.log.warn(
          {
            event: 'security.rejected',
            code: error.code,
            method: request.method,
            url: request.url,
            ip: request.ip,
            reqId: request.id,
          },
          'security.rejected',
        );
      }
      void reply.status(error.status).send(body(error.code, error.message, error.details));
      return;
    }
    if (error instanceof InvariantViolation) {
      request.log.fatal(loggable(error), 'invariant violated');
      void reply.status(500).send(body('INTERNAL', 'Internal error'));
      return;
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      // an invalid id in the path names a resource that does not exist; body and query stay 400
      if (error.validationContext === 'params') {
        void reply
          .status(404)
          .send(body('NOT_FOUND', `Route ${request.method} ${request.url} not found`));
        return;
      }
      const details = error.validation.map((issue) => ({
        path: issue.instancePath,
        message: issue.message,
      }));
      void reply.status(400).send(body('VALIDATION_ERROR', 'Request validation failed', details));
      return;
    }
    if (isDatabaseUnavailable(error)) {
      request.log.error(loggable(error), 'database unavailable');
      void reply
        .status(503)
        .send(body('SERVICE_UNAVAILABLE', 'The service is temporarily unavailable, try again'));
      return;
    }
    if (isResponseSerializationError(error)) {
      request.log.error(loggable(error), 'response does not match its schema');
      void reply.status(500).send(body('INTERNAL', 'Internal error'));
      return;
    }
    const status = statusOf(error);
    if (status >= 500) {
      request.log.error(loggable(error), 'unhandled error');
      void reply.status(500).send(body('INTERNAL', 'Internal error'));
      return;
    }
    const client = CLIENT_ERRORS[status] ?? {
      code: 'VALIDATION_ERROR',
      message: 'Request rejected',
    };
    void reply.status(status).send(body(client.code, client.message));
  });
}

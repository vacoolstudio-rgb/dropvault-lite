import type { ApiError } from '@dropvault/contracts';
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from 'fastify-type-provider-zod';

import { isDatabaseUnavailable } from '../db/db-availability.js';

import type { App } from './app.types.js';
import { HttpError } from './http-error.js';

const body = (code: ApiError['error']['code'], message: string, details?: unknown): ApiError => ({
  error: details === undefined ? { code, message } : { code, message, details },
});

const statusOf = (error: unknown): number =>
  typeof error === 'object' &&
  error !== null &&
  'statusCode' in error &&
  typeof error.statusCode === 'number'
    ? error.statusCode
    : 500;

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'Error');

const CLIENT_ERROR_CODES: Readonly<Record<number, ApiError['error']['code']>> = {
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
};

// Every error leaves through here with the canonical body (docs/PLAN.md §2).
export function registerErrorHandling(app: App): void {
  app.setNotFoundHandler((request, reply) => {
    void reply
      .status(404)
      .send(body('NOT_FOUND', `Route ${request.method} ${request.url} not found`));
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      void reply.status(error.status).send(body(error.code, error.message, error.details));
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
      request.log.error({ err: error }, 'database unavailable');
      void reply
        .status(503)
        .send(body('SERVICE_UNAVAILABLE', 'The service is temporarily unavailable, try again'));
      return;
    }
    if (isResponseSerializationError(error)) {
      request.log.error({ err: error }, 'response does not match its schema');
      void reply.status(500).send(body('INTERNAL', 'Internal error'));
      return;
    }
    const status = statusOf(error);
    if (status >= 500) {
      request.log.error({ err: error }, 'unhandled error');
      void reply.status(500).send(body('INTERNAL', 'Internal error'));
      return;
    }
    const code = CLIENT_ERROR_CODES[status] ?? 'VALIDATION_ERROR';
    void reply.status(status).send(body(code, messageOf(error)));
  });
}

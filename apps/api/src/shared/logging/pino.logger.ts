import type { FastifyBaseLogger } from 'fastify';

import type { LogFields, Logger } from '../core/logger.interface.js';

export class PinoLogger implements Logger {
  constructor(private readonly log: FastifyBaseLogger) {}

  info(event: string, fields: LogFields): void {
    this.log.info({ event, ...fields }, event);
  }

  warn(event: string, fields: LogFields): void {
    this.log.warn({ event, ...fields }, event);
  }

  error(event: string, fields: LogFields): void {
    this.log.error({ event, ...fields }, event);
  }
}

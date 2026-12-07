import type { Logger } from '../core/logger.interface.js';

export class NullLogger implements Logger {
  info(): void {
    // intentionally silent
  }

  warn(): void {
    // intentionally silent
  }

  error(): void {
    // intentionally silent
  }
}

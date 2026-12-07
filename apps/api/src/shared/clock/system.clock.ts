import type { Clock } from '../core/clock.interface.js';

// Wall-clock implementation. The only place allowed to call `new Date()`.
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

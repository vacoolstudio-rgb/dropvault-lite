import type { Clock } from '../core/clock.interface.js';

// Deterministic clock for tests: time moves only when the test says so.
export class FakeClock implements Clock {
  private currentMs: number;

  constructor(start: Date) {
    this.currentMs = start.getTime();
  }

  now(): Date {
    return new Date(this.currentMs);
  }

  set(date: Date): void {
    this.currentMs = date.getTime();
  }

  advance(ms: number): void {
    this.currentMs += ms;
  }
}

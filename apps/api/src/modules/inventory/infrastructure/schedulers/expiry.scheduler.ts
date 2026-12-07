import type { FastifyBaseLogger } from 'fastify';

// setInterval sweeper: returns expired units to stock for everyone (R7). Not started in tests.
export class ExpiryScheduler {
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly releaseExpired: () => Promise<number>,
    private readonly intervalMs: number,
  ) {}

  private async tick(log: FastifyBaseLogger): Promise<void> {
    try {
      const released = await this.releaseExpired();
      if (released > 0) log.info({ released }, 'expired reservations released');
    } catch (error: unknown) {
      log.error({ err: error }, 'expiry sweep failed');
    }
  }

  start(log: FastifyBaseLogger): void {
    if (this.timer !== undefined) return;
    this.timer = setInterval(() => {
      void this.tick(log);
    }, this.intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }
}

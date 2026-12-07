import { Writable } from 'node:stream';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createOffer, createPlayer, sessionCookie } from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';
import { deliverWebhook } from './helpers/webhook.js';

const T0 = new Date('2026-12-07T20:00:00.000Z');

interface LogLine {
  level?: number;
  event?: string;
  outcome?: string;
  code?: string;
  reqId?: string;
  playerId?: string;
  msg?: string;
}

const isLogLine = (value: unknown): value is LogLine => typeof value === 'object' && value !== null;

// Captures pino lines in memory: the business and security events must be there, secrets must not.
class LogSink extends Writable {
  readonly lines: LogLine[] = [];

  override _write(chunk: Buffer, _encoding: BufferEncoding, done: () => void): void {
    for (const raw of chunk.toString('utf8').split('\n')) {
      if (raw.trim() === '') continue;
      const parsed: unknown = JSON.parse(raw);
      if (isLogLine(parsed)) this.lines.push(parsed);
    }
    done();
  }
}

describe('application log', () => {
  let context: TestContext;
  const sink = new LogSink();

  beforeAll(async () => {
    context = await createTestContext({
      start: T0,
      env: { LOG_LEVEL: 'info' },
      loggerStream: sink,
    });
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('writes one event per business step and returns x-request-id', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty: 1 },
    });
    expect(reserved.headers['x-request-id']).toBeDefined();
    const reservationId = reserved.json<{ id: string }>().id;
    const paid = await context.app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie },
      payload: { reservationId },
    });
    const paymentId = paid.json<{ id: string }>().id;
    await deliverWebhook(context.app, context.config, {
      eventId: `evt_${paymentId}_succeeded`,
      paymentId,
      status: 'succeeded',
    });

    const events = sink.lines.map((line) => line.event);
    expect(events).toContain('reservation.created');
    expect(events).toContain('payment.created');
    expect(events).toContain('webhook.received');
    const applied = sink.lines.find((line) => line.event === 'webhook.applied');
    expect(applied?.outcome).toBe('order_created');
    // request-scoped player context after requireSession
    expect(sink.lines.some((line) => line.playerId === player.id)).toBe(true);
    // cookies and secrets never appear
    const text = JSON.stringify(sink.lines);
    expect(text).not.toContain(context.config.get('WEBHOOK_SECRET'));
    expect(text).not.toContain(context.config.get('SESSION_SECRET'));
    expect(text).not.toMatch(/sid=/);
  });

  it('a rejected webhook signature is a warn-level security event', async () => {
    const before = sink.lines.length;
    const response = await deliverWebhook(
      context.app,
      context.config,
      {
        eventId: 'evt_bad',
        paymentId: '00000000-0000-4000-8000-000000000000',
        status: 'succeeded',
      },
      'deadbeef',
    );
    expect(response.statusCode).toBe(401);
    const fresh = sink.lines.slice(before);
    const security = fresh.find((line) => line.event === 'security.rejected');
    expect(security?.level).toBe(40);
    expect(security?.code).toBe('INVALID_SIGNATURE');
    expect(security?.reqId).toBeDefined();
    expect(
      fresh.some((line) => line.event === 'webhook.rejected' && line.code === 'INVALID_SIGNATURE'),
    ).toBe(true);
  });
});

import type { WebhookOutcome } from '@dropvault/contracts';

import type { Db } from '../../../../shared/db/prisma.client.js';
import type { InboxEntry, WebhookInboxRepository } from '../../domain/index.js';

interface OutcomeRow {
  outcome: WebhookOutcome | null;
}

export class PrismaWebhookInboxRepository implements WebhookInboxRepository {
  constructor(private readonly db: Db) {}

  async record(entry: InboxEntry): Promise<boolean> {
    const inserted = await this.db.$executeRaw`
      INSERT INTO webhook_inbox (event_id, payment_id, status, received_at)
      VALUES (${entry.eventId}, ${entry.paymentId}::uuid, ${entry.status}, ${entry.receivedAt}::timestamptz)
      ON CONFLICT (event_id) DO NOTHING`;
    return inserted === 1;
  }

  async outcomeOf(eventId: string): Promise<WebhookOutcome | null> {
    const rows = await this.db.$queryRaw<
      OutcomeRow[]
    >`SELECT outcome FROM webhook_inbox WHERE event_id = ${eventId}`;
    return rows[0]?.outcome ?? null;
  }

  async setOutcome(eventId: string, outcome: WebhookOutcome): Promise<void> {
    await this.db
      .$executeRaw`UPDATE webhook_inbox SET outcome = ${outcome} WHERE event_id = ${eventId}`;
  }
}

import type { WebhookOutcome } from '@dropvault/contracts';

import type { Db } from '../../../../shared/db/prisma.client.js';
import type { InboxEntry, RecordResult, WebhookInboxRepository } from '../../domain/index.js';

interface InsertedRow {
  event_id: string;
}
interface ExistingRow {
  payment_id: string;
  outcome: WebhookOutcome | null;
}

export class PrismaWebhookInboxRepository implements WebhookInboxRepository {
  constructor(private readonly db: Db) {}

  // One INSERT … ON CONFLICT DO NOTHING RETURNING; the existing row is read only on a conflict.
  async record(entry: InboxEntry): Promise<RecordResult> {
    const inserted = await this.db.$queryRaw<InsertedRow[]>`
      INSERT INTO webhook_inbox (event_id, payment_id, status, received_at)
      VALUES (${entry.eventId}, ${entry.paymentId}::uuid, ${entry.status}, ${entry.receivedAt}::timestamptz)
      ON CONFLICT (event_id) DO NOTHING
      RETURNING event_id`;
    if (inserted.length === 1) return { recorded: true };
    const existing = await this.db.$queryRaw<ExistingRow[]>`
      SELECT payment_id, outcome FROM webhook_inbox WHERE event_id = ${entry.eventId}`;
    const row = existing[0];
    return { recorded: false, paymentId: row?.payment_id ?? '', outcome: row?.outcome ?? null };
  }

  async setOutcome(eventId: string, outcome: WebhookOutcome): Promise<void> {
    await this.db
      .$executeRaw`UPDATE webhook_inbox SET outcome = ${outcome} WHERE event_id = ${eventId}`;
  }
}

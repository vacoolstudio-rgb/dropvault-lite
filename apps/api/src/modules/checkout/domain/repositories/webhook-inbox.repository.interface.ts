import type { ProviderOutcome, WebhookOutcome } from '@dropvault/contracts';

export interface InboxEntry {
  readonly eventId: string;
  readonly paymentId: string;
  readonly status: ProviderOutcome;
  readonly receivedAt: Date;
}

export interface WebhookInboxRepository {
  // false when the eventId was already recorded (duplicate delivery).
  record(entry: InboxEntry): Promise<boolean>;
  outcomeOf(eventId: string): Promise<WebhookOutcome | null>;
  setOutcome(eventId: string, outcome: WebhookOutcome): Promise<void>;
}

import type { ProviderOutcome, WebhookOutcome } from '@dropvault/contracts';

export interface InboxEntry {
  readonly eventId: string;
  readonly paymentId: string;
  readonly status: ProviderOutcome;
  readonly receivedAt: Date;
}

export type RecordResult =
  | { readonly recorded: true }
  // the eventId was already recorded: for which payment, and with which outcome
  | {
      readonly recorded: false;
      readonly paymentId: string;
      readonly outcome: WebhookOutcome | null;
    };

export interface WebhookInboxRepository {
  record(entry: InboxEntry): Promise<RecordResult>;
  setOutcome(eventId: string, outcome: WebhookOutcome): Promise<void>;
}

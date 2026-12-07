import type { WebhookEvent } from '@dropvault/contracts';

export interface WebhookSigner {
  sign(event: WebhookEvent): string;
  isValid(event: WebhookEvent, signature: string | undefined): boolean;
}

import { createHmac, timingSafeEqual } from 'node:crypto';

import { type WebhookEvent, webhookSignaturePayload } from '@dropvault/contracts';

import type { WebhookSigner } from '../../domain/index.js';

// HMAC-SHA256 over `eventId.paymentId.status` (docs/PLAN.md D3), hex encoded.
export class HmacWebhookSigner implements WebhookSigner {
  constructor(private readonly secret: string) {}

  sign(event: WebhookEvent): string {
    return createHmac('sha256', this.secret).update(webhookSignaturePayload(event)).digest('hex');
  }

  isValid(event: WebhookEvent, signature: string | undefined): boolean {
    if (signature === undefined) return false;
    const expected = Buffer.from(this.sign(event), 'hex');
    const actual = Buffer.from(signature, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}

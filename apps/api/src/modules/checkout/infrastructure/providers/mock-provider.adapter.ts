import {
  WEBHOOK_SIGNATURE_HEADER,
  type WebhookEvent,
  type WebhookResult,
  webhookResultSchema,
} from '@dropvault/contracts';

import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CheckoutError,
  providerDeliveryFailed,
  type WebhookSigner,
} from '../../domain/index.js';

// The whole "payment provider": one signed POST to our own webhook. No queue, no retry; a 5 s
// abort guards the request against a hung loopback call.
export class MockProviderAdapter {
  constructor(
    private readonly signer: WebhookSigner,
    private readonly webhookUrl: string,
  ) {}

  async deliver(event: WebhookEvent): Promise<Result<WebhookResult, CheckoutError>> {
    let response: Response;
    try {
      response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [WEBHOOK_SIGNATURE_HEADER]: this.signer.sign(event),
        },
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(5000),
      });
    } catch (error: unknown) {
      return err(providerDeliveryFailed(error instanceof Error ? error.message : 'network error'));
    }
    if (!response.ok) return err(providerDeliveryFailed(`webhook answered ${response.status}`));
    const parsed = webhookResultSchema.safeParse(await response.json());
    return parsed.success
      ? ok(parsed.data)
      : err(providerDeliveryFailed('unexpected webhook body'));
  }
}

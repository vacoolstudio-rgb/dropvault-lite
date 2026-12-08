import {
  WEBHOOK_SIGNATURE_HEADER,
  type WebhookEvent,
  type WebhookResult,
  webhookResultSchema,
} from '@dropvault/contracts';

import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CheckoutError,
  type ProviderGateway,
  providerDeliveryFailed,
  type WebhookSigner,
  type WebhookTransport,
} from '../../domain/index.js';

// The whole "payment provider": sign the event and deliver it once through the transport.
export class MockProviderAdapter implements ProviderGateway {
  constructor(
    private readonly signer: WebhookSigner,
    private readonly transport: WebhookTransport,
    private readonly webhookUrl: string,
  ) {}

  async deliver(event: WebhookEvent): Promise<Result<WebhookResult, CheckoutError>> {
    let response;
    try {
      response = await this.transport.post({
        url: this.webhookUrl,
        headers: {
          'content-type': 'application/json',
          [WEBHOOK_SIGNATURE_HEADER]: this.signer.sign(event),
        },
        body: JSON.stringify(event),
      });
    } catch (error: unknown) {
      return err(providerDeliveryFailed(error instanceof Error ? error.message : 'network error'));
    }
    if (response.status < 200 || response.status >= 300) {
      return err(providerDeliveryFailed(`webhook answered ${response.status}`));
    }
    const parsed = webhookResultSchema.safeParse(response.body);
    return parsed.success
      ? ok(parsed.data)
      : err(providerDeliveryFailed('unexpected webhook body'));
  }
}

import type { WebhookEvent, WebhookResult } from '@dropvault/contracts';

import type { Result } from '../../../../shared/core/result.js';
import type { CheckoutError } from '../checkout.errors.js';

// The mock provider's only job: deliver one signed webhook to our own endpoint.
export interface ProviderGateway {
  deliver(event: WebhookEvent): Promise<Result<WebhookResult, CheckoutError>>;
}

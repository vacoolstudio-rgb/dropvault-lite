import { createHmac } from 'node:crypto';

import {
  WEBHOOK_SIGNATURE_HEADER,
  type WebhookEvent,
  webhookSignaturePayload,
} from '@dropvault/contracts';
import type { LightMyRequestResponse } from 'fastify';

import type { ConfigService } from '../../src/shared/config/config.service.js';
import type { App } from '../../src/shared/http/app.types.js';

export const signEvent = (config: ConfigService, event: WebhookEvent): string =>
  createHmac('sha256', config.get('WEBHOOK_SECRET'))
    .update(webhookSignaturePayload(event))
    .digest('hex');

// Delivers a webhook the way the provider would: straight to the endpoint, with a valid HMAC.
export const deliverWebhook = (
  app: App,
  config: ConfigService,
  event: WebhookEvent,
  signature?: string,
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: '/api/webhooks/payment',
    headers: { [WEBHOOK_SIGNATURE_HEADER]: signature ?? signEvent(config, event) },
    payload: event,
  });

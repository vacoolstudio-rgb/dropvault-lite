import { WEBHOOK_SIGNATURE_HEADER } from '@dropvault/contracts';

import type { App, Controller } from '../../../../shared/http/app.types.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { WebhookService } from '../../application/index.js';
import { WebhookEventDto, WebhookResultDto } from '../dto/payment.dto.js';

// Called by the provider, so no session: the HMAC header is the authentication (invariant 3).
export class WebhookController implements Controller {
  constructor(private readonly webhooks: WebhookService) {}

  register(app: App): void {
    app.post(
      '/api/webhooks/payment',
      { schema: { body: WebhookEventDto.schema, response: { 200: WebhookResultDto.schema } } },
      async (request) => {
        const header = request.headers[WEBHOOK_SIGNATURE_HEADER];
        const signature = Array.isArray(header) ? header[0] : header;
        return unwrap(await this.webhooks.handle(request.body, signature));
      },
    );
  }
}

import type {
  WebhookDelivery,
  WebhookTransport,
  WebhookTransportResponse,
} from '../../domain/index.js';

const DELIVERY_TIMEOUT_MS = 5000;

// One POST, a 5 s abort, no retry: whatever happens is reported back as the provider's answer.
export class HttpWebhookTransport implements WebhookTransport {
  async post(delivery: WebhookDelivery): Promise<WebhookTransportResponse> {
    const response = await fetch(delivery.url, {
      method: 'POST',
      headers: delivery.headers,
      body: delivery.body,
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
    });
    try {
      const body: unknown = await response.json();
      return { status: response.status, body };
    } catch {
      // a non-JSON answer (proxy error page) is still an answer with a status
      return { status: response.status, body: null };
    }
  }
}

// How the mock provider reaches the store's webhook. HTTP over loopback in the process, in-process
// through app.inject in tests. Network failures are thrown; HTTP answers come back as status + body.
export interface WebhookDelivery {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export interface WebhookTransportResponse {
  readonly status: number;
  readonly body: unknown;
}

export interface WebhookTransport {
  post(delivery: WebhookDelivery): Promise<WebhookTransportResponse>;
}

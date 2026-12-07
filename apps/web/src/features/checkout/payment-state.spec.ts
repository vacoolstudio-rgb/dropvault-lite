import { describe, expect, it } from 'vitest';

import { paymentPollMs } from './checkout.api.js';
import {
  isPaymentConfirmed,
  isPaymentTerminal,
  paymentLabel,
  paymentTone,
} from './payment-state.js';

describe('payment state', () => {
  it('confirms only succeeded', () => {
    expect(isPaymentConfirmed('succeeded')).toBe(true);
    expect(isPaymentConfirmed('pending')).toBe(false);
    expect(isPaymentConfirmed('failed')).toBe(false);
    expect(isPaymentConfirmed('refund_required')).toBe(false);
  });

  it('polls once a second only while pending', () => {
    expect(isPaymentTerminal('pending')).toBe(false);
    expect(isPaymentTerminal('succeeded')).toBe(true);
    expect(paymentPollMs('pending')).toBe(1000);
    expect(paymentPollMs('succeeded')).toBe(0);
    expect(paymentPollMs('refund_required')).toBe(0);
    expect(paymentPollMs(undefined)).toBe(0);
  });

  it('maps every status to a tone and a label', () => {
    expect(paymentTone('succeeded')).toBe('ok');
    expect(paymentTone('refund_required')).toBe('bad');
    expect(paymentLabel('pending')).toContain('provider');
  });
});

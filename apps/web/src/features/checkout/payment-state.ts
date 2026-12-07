import type { PaymentStatus } from '@dropvault/contracts';

import type { BadgeTone } from '../../shared/ui/Badge.js';

// A purchase is confirmed only when the server says `succeeded` (CLAUDE.md §7).
export const isPaymentConfirmed = (status: PaymentStatus): boolean => status === 'succeeded';
export const isPaymentTerminal = (status: PaymentStatus): boolean => status !== 'pending';

export const paymentTone = (status: PaymentStatus): BadgeTone => {
  switch (status) {
    case 'succeeded': {
      return 'ok';
    }
    case 'pending': {
      return 'warn';
    }
    case 'failed':
    case 'refund_required': {
      return 'bad';
    }
  }
};

export const paymentLabel = (status: PaymentStatus): string => {
  switch (status) {
    case 'succeeded': {
      return 'Paid';
    }
    case 'pending': {
      return 'Waiting for the provider';
    }
    case 'failed': {
      return 'Payment failed';
    }
    case 'refund_required': {
      return 'Paid too late — refund required';
    }
  }
};

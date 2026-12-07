import type { WebhookOutcome } from '@dropvault/contracts';
import { memo } from 'react';

export interface DeliveryEntry {
  readonly id: number;
  readonly outcome: WebhookOutcome;
  readonly duplicate: boolean;
  readonly requested: 'succeeded' | 'failed';
}

interface DeliveryLogProps {
  readonly entries: readonly DeliveryEntry[];
}

// Every webhook delivery made from this page and what the store answered (duplicates visible).
function DeliveryLogView({ entries }: DeliveryLogProps) {
  if (entries.length === 0) return null;
  return (
    <table className="table" aria-label="Webhook deliveries">
      <thead>
        <tr>
          <th>#</th>
          <th>Sent</th>
          <th>Store answered</th>
          <th>Duplicate</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.id}>
            <td>{entry.id}</td>
            <td>{entry.requested}</td>
            <td>{entry.outcome}</td>
            <td>{entry.duplicate ? 'yes — nothing changed' : 'no'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const DeliveryLog = memo(DeliveryLogView);

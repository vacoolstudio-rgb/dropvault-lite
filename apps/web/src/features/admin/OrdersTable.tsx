import type { AdminOrderView } from '@dropvault/contracts';
import { memo } from 'react';

import { formatDateTime, formatMoney } from '../../shared/time/format.js';

interface OrdersTableProps {
  readonly items: readonly AdminOrderView[];
}

function OrdersTableView({ items }: OrdersTableProps) {
  if (items.length === 0) return <p className="muted">No orders yet.</p>;
  return (
    <table className="table" aria-label="Orders">
      <thead>
        <tr>
          <th>When</th>
          <th>Player</th>
          <th>Offer</th>
          <th>Units</th>
          <th>Amount</th>
          <th>Order id</th>
        </tr>
      </thead>
      <tbody>
        {items.map((order) => (
          <tr key={order.id}>
            <td>{formatDateTime(order.createdAt)}</td>
            <td>{order.playerUsername}</td>
            <td>{order.offerName}</td>
            <td>{order.qty}</td>
            <td>{formatMoney(order.amountMinor, order.currency)}</td>
            <td>
              <code>{order.id}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const OrdersTable = memo(OrdersTableView);

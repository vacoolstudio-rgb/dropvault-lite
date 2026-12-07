import { QRCodeSVG } from 'qrcode.react';
import { memo } from 'react';

import { formatDateTime, formatMoney } from '../../shared/time/format.js';

interface ReceiptProps {
  readonly orderId: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly createdAt: string;
}

// R22: the QR encodes the order id and is drawn locally.
function ReceiptView({ orderId, qty, amountMinor, currency, createdAt }: ReceiptProps) {
  return (
    <section className="card" aria-label="Receipt">
      <h3>Receipt</h3>
      <div className="row">
        <span className="qr">
          <QRCodeSVG value={orderId} size={128} />
        </span>
        <div>
          <div>
            Order <code>{orderId}</code>
          </div>
          <div>
            {qty} × {formatMoney(amountMinor / qty, currency)} ={' '}
            <strong>{formatMoney(amountMinor, currency)}</strong>
          </div>
          <div className="muted">{formatDateTime(createdAt)}</div>
        </div>
      </div>
    </section>
  );
}

export const Receipt = memo(ReceiptView);

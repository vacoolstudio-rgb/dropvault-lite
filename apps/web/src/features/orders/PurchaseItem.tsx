import type { PaymentStatus } from '@dropvault/contracts';
import { QRCodeSVG } from 'qrcode.react';
import { memo } from 'react';
import { Link } from 'react-router';

import { formatDateTime, formatMoney } from '../../shared/time/format.js';
import { Badge } from '../../shared/ui/Badge.js';
import { paymentLabel, paymentTone } from '../checkout/payment-state.js';

interface PurchaseItemProps {
  readonly paymentId: string;
  readonly orderId: string | null;
  readonly offerId: string;
  readonly offerName: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly createdAt: string;
}

function PurchaseItemView(props: PurchaseItemProps) {
  return (
    <article className="card">
      <div className="row">
        <Badge tone={paymentTone(props.status)}>{paymentLabel(props.status)}</Badge>
        <strong>
          <Link to={`/offers/${props.offerId}`}>{props.offerName}</Link>
        </strong>
      </div>
      <div className="row">
        <span>
          {props.qty} unit{props.qty > 1 ? 's' : ''}
        </span>
        <span>{formatMoney(props.amountMinor, props.currency)}</span>
        <span className="muted">{formatDateTime(props.createdAt)}</span>
        <Link to={`/payments/${props.paymentId}`}>Payment</Link>
        {props.status === 'pending' && <Link to={`/pay/${props.paymentId}`}>Continue payment</Link>}
      </div>
      {props.orderId !== null && (
        <div className="row">
          <span className="qr">
            <QRCodeSVG value={props.orderId} size={96} />
          </span>
          <code className="muted">{props.orderId}</code>
        </div>
      )}
    </article>
  );
}

export const PurchaseItem = memo(PurchaseItemView);

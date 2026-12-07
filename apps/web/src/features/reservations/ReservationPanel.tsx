import { memo } from 'react';

import type { RequestFailure } from '../../shared/api/api-error.js';
import { Badge } from '../../shared/ui/Badge.js';
import { Button } from '../../shared/ui/Button.js';
import { Countdown } from '../../shared/ui/Countdown.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

interface ReservationPanelProps {
  readonly qty: number;
  readonly expiresAt: string;
  readonly isBusy: boolean;
  readonly error: RequestFailure | null;
  readonly onPay: () => void;
}

function ReservationPanelView({ qty, expiresAt, isBusy, error, onPay }: ReservationPanelProps) {
  return (
    <section className="card" aria-label="Your reservation">
      <div className="row">
        <Badge tone="ok">Reserved</Badge>
        <span>
          {qty} unit{qty > 1 ? 's' : ''} held for you
        </span>
      </div>
      <div>
        Time left: <Countdown until={expiresAt} whenPassed={<Badge tone="bad">Expired</Badge>} />
      </div>
      <p className="muted">The window is fixed: it cannot be extended. Pay before it ends.</p>
      {error !== null && <ErrorNotice error={error} />}
      <div>
        <Button onClick={onPay} disabled={isBusy}>
          {isBusy ? 'Starting payment…' : 'Pay now'}
        </Button>
      </div>
    </section>
  );
}

export const ReservationPanel = memo(ReservationPanelView);

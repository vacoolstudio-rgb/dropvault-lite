import { RESERVATION_MAX_QTY, RESERVATION_MIN_QTY } from '@dropvault/contracts';
import { memo, useCallback, useState } from 'react';

import type { RequestFailure } from '../../shared/api/api-error.js';
import type { OfferStatus } from '../../shared/time/status.js';
import { Button } from '../../shared/ui/Button.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

interface ReserveFormProps {
  readonly status: OfferStatus;
  readonly maxQty: number;
  readonly isBusy: boolean;
  readonly error: RequestFailure | null;
  readonly onReserve: (qty: number) => void;
}

const QTY_OPTIONS = Array.from(
  { length: RESERVATION_MAX_QTY - RESERVATION_MIN_QTY + 1 },
  (_, index) => RESERVATION_MIN_QTY + index,
);

const buttonLabel = (status: OfferStatus, isBusy: boolean): string => {
  if (isBusy) return 'Reserving…';
  if (status === 'upcoming') return 'Opens soon';
  if (status === 'sold_out') return 'Sold out';
  return 'Reserve';
};

function ReserveFormView({ status, maxQty, isBusy, error, onReserve }: ReserveFormProps) {
  const [qty, setQty] = useState(1);
  const submit = useCallback(
    (event: { preventDefault: () => void }) => {
      event.preventDefault();
      onReserve(Math.min(qty, maxQty));
    },
    [onReserve, qty, maxQty],
  );
  const isDisabled = isBusy || status !== 'live' || maxQty < 1;
  return (
    <form className="form" onSubmit={submit}>
      <label>
        Units (1–{Math.max(maxQty, 1)})
        <select
          value={Math.min(qty, Math.max(maxQty, 1))}
          onChange={(event) => setQty(Number(event.target.value))}
        >
          {QTY_OPTIONS.filter((value) => value <= Math.max(maxQty, 1)).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      {error !== null && <ErrorNotice error={error} />}
      <Button type="submit" disabled={isDisabled}>
        {buttonLabel(status, isBusy)}
      </Button>
    </form>
  );
}

export const ReserveForm = memo(ReserveFormView);

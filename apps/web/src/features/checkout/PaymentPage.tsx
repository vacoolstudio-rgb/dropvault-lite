import { type JSX, useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import { useAppSelector } from '../../app/hooks.js';
import { toRequestFailure } from '../../shared/api/api-error.js';
import { formatMoney } from '../../shared/time/format.js';
import { serverNow } from '../../shared/time/server-clock.js';
import { Badge } from '../../shared/ui/Badge.js';
import { Button } from '../../shared/ui/Button.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

import { checkoutApi, paymentPollMs, usePaymentQuery, useSettleMutation } from './checkout.api.js';
import { type DeliveryEntry, DeliveryLog } from './DeliveryLog.js';
import { isPaymentConfirmed, paymentLabel, paymentTone } from './payment-state.js';
import { Receipt } from './Receipt.js';

// Trusts the API only: pending -> poll once a second, succeeded -> confirmed with order and QR.
export function PaymentPage(): JSX.Element {
  const { id = '' } = useParams();
  // The interval comes from the cached status, so it is 0 the moment the status turns terminal.
  const selectPayment = useMemo(() => checkoutApi.endpoints.payment.select(id), [id]);
  const cachedStatus = useAppSelector((state) => selectPayment(state).data?.status);
  const cachedCreatedAt = useAppSelector((state) => selectPayment(state).data?.createdAt);
  const pendingForMs =
    cachedCreatedAt === undefined ? 0 : serverNow() - Date.parse(cachedCreatedAt);
  const payment = usePaymentQuery(id, {
    pollingInterval: paymentPollMs(cachedStatus, pendingForMs),
    skipPollingIfUnfocused: true,
  });
  const [settle, settleState] = useSettleMutation();
  const [deliveries, setDeliveries] = useState<readonly DeliveryEntry[]>([]);
  const failure = useMemo(
    () => (settleState.error === undefined ? null : toRequestFailure(settleState.error)),
    [settleState.error],
  );
  const status = payment.data?.status;

  // Demo of the duplicate delivery: the same outcome again carries the same eventId (R12).
  const onDeliverAgain = useCallback(() => {
    if (status !== 'succeeded' && status !== 'failed') return;
    const requested = status;
    void (async () => {
      try {
        const result = await settle({ paymentId: id, outcome: requested }).unwrap();
        setDeliveries((entries) => [
          ...entries,
          {
            id: entries.length + 1,
            outcome: result.webhook.outcome,
            duplicate: result.webhook.duplicate,
            requested,
          },
        ]);
      } catch {
        // the failure is already in settleState.error and rendered by ErrorNotice
      }
    })();
  }, [settle, id, status]);

  if (payment.isLoading) return <p className="muted">Loading payment…</p>;
  if (payment.error !== undefined && payment.data === undefined)
    return <ErrorNotice error={toRequestFailure(payment.error)} />;
  const view = payment.data;
  if (view === undefined) return <p className="muted">Payment not found.</p>;

  return (
    <div>
      <h2>Payment</h2>
      <div className="card">
        <div className="row">
          <Badge tone={paymentTone(view.status)}>{paymentLabel(view.status)}</Badge>
          <span>{formatMoney(view.amountMinor, view.currency)}</span>
          {view.status === 'pending' && (
            <span className="muted">Waiting for the provider webhook…</span>
          )}
        </div>
        {view.status === 'refund_required' && (
          <p className="muted">
            The reservation window had ended when the provider confirmed. No units were sold and
            nothing was delivered; a refund is required.
          </p>
        )}
        {view.status === 'failed' && (
          <p className="muted">The provider declined; the units went back to stock.</p>
        )}
        {failure !== null && <ErrorNotice error={failure} />}
        <div className="row">
          {(view.status === 'succeeded' || view.status === 'failed') && (
            <Button variant="secondary" onClick={onDeliverAgain} disabled={settleState.isLoading}>
              Deliver the webhook again
            </Button>
          )}
          <Link to={`/offers/${view.offerId}`}>Back to the offer</Link>
          <Link to="/me/purchases">My purchases</Link>
          <Link to="/offers">More drops</Link>
        </div>
        <DeliveryLog entries={deliveries} />
      </div>
      {isPaymentConfirmed(view.status) && view.orderId !== undefined && (
        <Receipt
          orderId={view.orderId}
          qty={view.qty}
          amountMinor={view.amountMinor}
          currency={view.currency}
          createdAt={view.createdAt}
        />
      )}
    </div>
  );
}

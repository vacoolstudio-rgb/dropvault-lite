import type { ProviderOutcome } from '@dropvault/contracts';
import { type JSX, useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { toRequestFailure } from '../../shared/api/api-error.js';
import { formatMoney } from '../../shared/time/format.js';
import { Button } from '../../shared/ui/Button.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

import { usePaymentQuery, useSettleMutation } from './checkout.api.js';
import { type DeliveryEntry, DeliveryLog } from './DeliveryLog.js';

// The "payment provider" page. Whatever is clicked here means nothing until the webhook lands.
export function PayPage(): JSX.Element {
  const { paymentId = '' } = useParams();
  const navigate = useNavigate();
  const payment = usePaymentQuery(paymentId, {
    selectFromResult: ({ data, error, isLoading }) => ({
      amountMinor: data?.amountMinor ?? 0,
      currency: data?.currency ?? 'USD',
      status: data?.status,
      error,
      isLoading,
    }),
  });
  const [settle, settleState] = useSettleMutation();
  // Interaction log of this page only: which deliveries were made and what the webhook answered.
  const [deliveries, setDeliveries] = useState<readonly DeliveryEntry[]>([]);
  const failure = useMemo(
    () => (settleState.error === undefined ? null : toRequestFailure(settleState.error)),
    [settleState.error],
  );

  const deliver = useCallback(
    (outcome: ProviderOutcome, shouldNavigate: boolean) => {
      void (async () => {
        try {
          const result = await settle({ paymentId, outcome }).unwrap();
          setDeliveries((entries) => [
            ...entries,
            {
              id: entries.length + 1,
              outcome: result.webhook.outcome,
              duplicate: result.webhook.duplicate,
              requested: outcome,
            },
          ]);
          if (shouldNavigate) await navigate(`/payments/${paymentId}`);
        } catch {
          // the failure is already in settleState.error and rendered by ErrorNotice
        }
      })();
    },
    [settle, paymentId, navigate],
  );
  const onSucceed = useCallback(() => deliver('succeeded', true), [deliver]);
  const onFail = useCallback(() => deliver('failed', true), [deliver]);
  const onDeliverAgain = useCallback(() => {
    if (payment.status === 'succeeded' || payment.status === 'failed')
      deliver(payment.status, false);
  }, [deliver, payment.status]);

  if (payment.isLoading) return <p className="muted">Loading payment…</p>;
  if (payment.error !== undefined) return <ErrorNotice error={toRequestFailure(payment.error)} />;
  if (payment.status === undefined) return <p className="muted">Payment not found.</p>;

  const isSettled = payment.status !== 'pending';
  return (
    <div>
      <div className="form">
        <h2>MockPay</h2>
        <p className="muted">
          Simulated provider. Pick an outcome; the provider calls the store webhook once per click.
        </p>
        <p>
          Amount: <strong>{formatMoney(payment.amountMinor, payment.currency)}</strong>
        </p>
        {isSettled ? (
          <p className="notice info">
            This payment is already settled ({payment.status}).{' '}
            <Link to={`/payments/${paymentId}`}>See its status</Link>.
          </p>
        ) : null}
        {failure !== null && <ErrorNotice error={failure} />}
        <div className="row">
          <Button onClick={onSucceed} disabled={settleState.isLoading || isSettled}>
            Pay (succeed)
          </Button>
          <Button variant="danger" onClick={onFail} disabled={settleState.isLoading || isSettled}>
            Fail
          </Button>
          <Button
            variant="secondary"
            onClick={onDeliverAgain}
            disabled={settleState.isLoading || !isSettled}
          >
            Deliver the webhook again
          </Button>
        </div>
      </div>
      <DeliveryLog entries={deliveries} />
    </div>
  );
}

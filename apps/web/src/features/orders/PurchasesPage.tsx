import type { JSX } from 'react';
import { Link } from 'react-router';

import { toRequestFailure } from '../../shared/api/api-error.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

import { usePurchasesQuery } from './orders.api.js';
import { PurchaseItem } from './PurchaseItem.js';

export function PurchasesPage(): JSX.Element {
  const purchases = usePurchasesQuery();
  if (purchases.isLoading) return <p className="muted">Loading purchases…</p>;
  if (purchases.error !== undefined && purchases.data === undefined)
    return <ErrorNotice error={toRequestFailure(purchases.error)} />;
  const items = purchases.data?.items ?? [];
  return (
    <div>
      <h2>My purchases</h2>
      {purchases.error !== undefined && <ErrorNotice error={toRequestFailure(purchases.error)} />}
      {items.length === 0 && (
        <p className="muted">
          Nothing yet. <Link to="/offers">Find a drop</Link>.
        </p>
      )}
      <div className="grid">
        {items.map((purchase) => (
          <PurchaseItem
            key={purchase.paymentId}
            paymentId={purchase.paymentId}
            orderId={purchase.orderId ?? null}
            offerId={purchase.offerId}
            offerName={purchase.offerName}
            qty={purchase.qty}
            amountMinor={purchase.amountMinor}
            currency={purchase.currency}
            status={purchase.status}
            createdAt={purchase.createdAt}
          />
        ))}
      </div>
    </div>
  );
}

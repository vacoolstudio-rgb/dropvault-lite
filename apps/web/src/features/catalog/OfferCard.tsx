import type { OfferView } from '@dropvault/contracts';
import { memo } from 'react';
import { Link } from 'react-router';

import { formatDateTime, formatMoney } from '../../shared/time/format.js';
import { Badge } from '../../shared/ui/Badge.js';
import { Countdown } from '../../shared/ui/Countdown.js';

interface OfferCardProps {
  readonly offer: OfferView;
}

const CATEGORY_LABEL = { currency_pack: 'Currency pack', skin: 'Skin', bundle: 'Bundle' } as const;

export const OfferCard = memo(function OfferCard({ offer }: OfferCardProps) {
  const isSoldOut = offer.available <= 0;
  return (
    <article className="card">
      <div className="row">
        <Badge>{CATEGORY_LABEL[offer.category]}</Badge>
        <span className="muted">{offer.gameName}</span>
      </div>
      <h3>
        <Link to={`/offers/${offer.id}`}>{offer.name}</Link>
      </h3>
      <div className="row">
        <strong>{formatMoney(offer.priceMinor, offer.currency)}</strong>
        <span className="muted">
          {offer.available} of {offer.stockTotal} left
        </span>
        {offer.perPlayerLimit !== null && (
          <span className="muted">max {offer.perPlayerLimit} per player</span>
        )}
      </div>
      <div>
        <Countdown
          until={offer.opensAt}
          prefix="Opens in "
          whenPassed={
            isSoldOut ? <Badge tone="bad">Sold out</Badge> : <Badge tone="ok">Live now</Badge>
          }
        />
      </div>
      <span className="muted">Opens {formatDateTime(offer.opensAt)}</span>
    </article>
  );
});

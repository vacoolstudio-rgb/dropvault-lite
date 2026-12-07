import type { OfferCategory } from '@dropvault/contracts';
import { memo } from 'react';
import { Link } from 'react-router';

import { formatDateTime, formatMoney } from '../../shared/time/format.js';
import { Badge } from '../../shared/ui/Badge.js';

import { Availability } from './Availability.js';
import { CATEGORY_LABEL } from './category-label.js';

interface OfferCardProps {
  readonly id: string;
  readonly name: string;
  readonly gameName: string;
  readonly category: OfferCategory;
  readonly priceMinor: number;
  readonly currency: string;
  readonly opensAt: string;
  readonly stockTotal: number;
  readonly stockReserved: number;
  readonly available: number;
  readonly perPlayerLimit: number | null;
}

function OfferCardView(props: OfferCardProps) {
  return (
    <article className="card">
      <div className="row">
        <Badge>{CATEGORY_LABEL[props.category]}</Badge>
        <span className="muted">{props.gameName}</span>
      </div>
      <h3>
        <Link to={`/offers/${props.id}`}>{props.name}</Link>
      </h3>
      <div className="row">
        <strong>{formatMoney(props.priceMinor, props.currency)}</strong>
        <span className="muted">
          {props.available} of {props.stockTotal} left
        </span>
        {props.perPlayerLimit !== null && (
          <span className="muted">max {props.perPlayerLimit} per player</span>
        )}
      </div>
      <Availability
        opensAt={props.opensAt}
        available={props.available}
        stockReserved={props.stockReserved}
      />
      <span className="muted">Opens {formatDateTime(props.opensAt)}</span>
    </article>
  );
}

export const OfferCard = memo(OfferCardView);

import type { OfferCategory } from '@dropvault/contracts';
import { memo } from 'react';

import { formatDateTime, formatMoney } from '../../shared/time/format.js';
import { Badge } from '../../shared/ui/Badge.js';
import { Availability } from '../catalog/Availability.js';
import { CATEGORY_LABEL } from '../catalog/category-label.js';

interface OfferDetailsProps {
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

function OfferDetailsView(props: OfferDetailsProps) {
  return (
    <section className="card">
      <span className="muted">{props.gameName}</span>
      <h2>{props.name}</h2>
      <div className="row">
        <strong>{formatMoney(props.priceMinor, props.currency)}</strong>
        <Badge>{CATEGORY_LABEL[props.category]}</Badge>
        <span className="muted">
          {props.available} of {props.stockTotal} available
        </span>
        {props.perPlayerLimit !== null && (
          <span className="muted">max {props.perPlayerLimit} per player</span>
        )}
      </div>
      <div className="row">
        <Availability
          opensAt={props.opensAt}
          available={props.available}
          stockReserved={props.stockReserved}
        />
        <span className="muted">opens {formatDateTime(props.opensAt)}</span>
      </div>
    </section>
  );
}

export const OfferDetails = memo(OfferDetailsView);

import { memo } from 'react';

import { useOfferStatus } from '../../shared/time/status.js';
import { Badge } from '../../shared/ui/Badge.js';
import { Countdown } from '../../shared/ui/Countdown.js';

interface AvailabilityProps {
  readonly opensAt: string;
  readonly available: number;
  readonly stockReserved: number;
}

// Subscribes to the clock at the boundary only: re-renders when upcoming -> live, not per tick.
function AvailabilityView({ opensAt, available, stockReserved }: AvailabilityProps) {
  const status = useOfferStatus(opensAt, available);
  if (status === 'upcoming') {
    return (
      <Countdown
        until={opensAt}
        prefix="Opens in "
        whenPassed={<Badge tone="ok">Live now</Badge>}
      />
    );
  }
  if (status === 'live') return <Badge tone="ok">Live now</Badge>;
  return (
    <span className="row">
      <Badge tone="bad">Sold out</Badge>
      {stockReserved > 0 && (
        <span className="muted">
          {stockReserved} unit{stockReserved > 1 ? 's' : ''} held and may return
        </span>
      )}
    </span>
  );
}

export const Availability = memo(AvailabilityView);

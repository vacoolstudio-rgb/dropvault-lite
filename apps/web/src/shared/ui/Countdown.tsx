import { memo, type ReactNode } from 'react';

import { formatDuration } from '../time/format.js';
import { useHasPassed, useServerNow } from '../time/server-clock.js';

interface CountdownProps {
  readonly until: string;
  readonly whenPassed: ReactNode;
  readonly prefix?: string;
}

interface TickingProps {
  readonly until: string;
  readonly prefix: string;
}

// Ticks on its own against the server clock, so the parent never re-renders per second.
function TickingView({ until, prefix }: TickingProps) {
  const now = useServerNow();
  return (
    <span className="countdown">
      {prefix}
      {formatDuration(Date.parse(until) - now)}
    </span>
  );
}
const Ticking = memo(TickingView);

function CountdownView({ until, whenPassed, prefix = '' }: CountdownProps) {
  const hasPassed = useHasPassed(until);
  return hasPassed ? <>{whenPassed}</> : <Ticking until={until} prefix={prefix} />;
}

export const Countdown = memo(CountdownView);

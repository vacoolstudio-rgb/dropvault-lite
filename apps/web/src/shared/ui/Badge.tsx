import { memo, type ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'ok' | 'warn' | 'bad';

interface BadgeProps {
  readonly children: ReactNode;
  readonly tone?: BadgeTone;
}

export const Badge = memo(function Badge({ children, tone = 'neutral' }: BadgeProps) {
  return <span className={tone === 'neutral' ? 'badge' : `badge ${tone}`}>{children}</span>;
});

import { memo, type ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'ok' | 'warn' | 'bad';

interface BadgeProps {
  readonly children: ReactNode;
  readonly tone?: BadgeTone;
}

function BadgeView({ children, tone = 'neutral' }: BadgeProps) {
  return <span className={tone === 'neutral' ? 'badge' : `badge ${tone}`}>{children}</span>;
}

export const Badge = memo(BadgeView);

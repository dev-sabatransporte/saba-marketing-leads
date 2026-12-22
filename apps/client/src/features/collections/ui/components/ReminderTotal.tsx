import { cn } from '@repo/ui/lib/utils';
import type { LucideIcon } from 'lucide-react';
import React from 'react';

/** One count of the history, e.g. "SMS enviados". */
export function ReminderTotal({
  title,
  value,
  dot,
  icon: Icon,
}: {
  title: string;
  value: string;
  /** Class with the color of the dot. */
  dot: string;
  icon: LucideIcon;
}): React.JSX.Element {
  return (
    <div className="px-4 py-3">
      <dt className="mb-1 flex items-center gap-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        <span className={cn('size-1.5 rounded-full', dot)} />
        {title}
        <Icon aria-hidden="true" className="ml-auto size-3.5 opacity-60" />
      </dt>
      <dd className="font-semibold text-lg tabular-nums">{value}</dd>
      <dd className="text-muted-foreground text-xs">Total histórico</dd>
    </div>
  );
}

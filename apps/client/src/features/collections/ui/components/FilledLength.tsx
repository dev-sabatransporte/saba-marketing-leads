import { cn } from '@repo/ui/lib/utils';
import React from 'react';

/** How long a text is once filled with the sample data, against its limit. */
export function FilledLength({
  length,
  max,
}: {
  length: number;
  max: number;
}): React.JSX.Element {
  return (
    <span
      className={cn(
        'text-muted-foreground text-xs tabular-nums',
        length > max && 'font-medium text-destructive'
      )}
    >
      {`Vista previa: ${length}/${max}`}
    </span>
  );
}

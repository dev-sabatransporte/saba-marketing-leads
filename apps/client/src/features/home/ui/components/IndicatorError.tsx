import { TriangleAlert } from 'lucide-react';
import React from 'react';

/** A failed figure: the rest of the card stays. */
export function IndicatorError({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <p
      role="alert"
      className="flex items-center gap-2 text-destructive text-sm"
    >
      <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </p>
  );
}

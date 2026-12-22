import React from 'react';

/** One figure on a Home card; `null` while it loads. */
export function Indicator({
  label,
  value,
  link,
}: {
  label: string;
  value: number | null;
  /** An `IndicatorLink` to the page behind the figure. */
  link?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="relative flex flex-col gap-1 rounded-lg border p-3">
      <dt className="flex items-center justify-between gap-2 text-muted-foreground text-xs">
        {label}
        {link}
      </dt>
      <dd className="font-semibold text-2xl tabular-nums">
        {value === null ? '—' : value}
      </dd>
    </div>
  );
}

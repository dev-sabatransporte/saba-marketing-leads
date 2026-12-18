import React from 'react';

/** One figure on a Home card; `null` while it loads. */
export function Indicator({
  label,
  value,
}: {
  label: string;
  value: number | null;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1 rounded-lg border p-3">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="font-semibold text-2xl tabular-nums">
        {value === null ? '—' : value}
      </dd>
    </div>
  );
}

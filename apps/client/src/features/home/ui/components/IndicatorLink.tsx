import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

/** Makes its whole `Indicator` clickable. */
export function IndicatorLink({
  href,
  label,
}: {
  href: string;
  label: string;
}): React.JSX.Element {
  return (
    <Link
      href={href}
      aria-label={label}
      className="outline-none after:absolute after:inset-0 after:rounded-lg hover:after:bg-foreground/5 focus-visible:after:ring-2 focus-visible:after:ring-ring"
    >
      <ArrowUpRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

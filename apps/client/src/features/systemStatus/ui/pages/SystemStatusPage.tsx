import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { SystemStatusCard } from '../widgets/SystemStatusCard';

/** For whoever runs the panel: reached from Ajustes, not from the menu. */
export function SystemStatusPage(): React.JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-2">
        <Link
          href="/marketing/settings"
          className="inline-flex w-fit items-center gap-1 text-muted-foreground text-sm hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Ajustes
        </Link>
        <h1 className="font-bold text-2xl">Estado del sistema</h1>
        <p className="text-muted-foreground text-sm">
          La API del panel y sus dependencias.
        </p>
      </header>
      <SystemStatusCard />
    </div>
  );
}

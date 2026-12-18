import React from 'react';
import { PageHeader } from '@/shared/ui/components/PageHeader';
import { PageShell } from '@/shared/ui/components/PageShell';

/** `children`: one card per section, each already behind its access. */
export function HomePage({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <PageShell>
      <PageHeader subtitle="Tus apartados de un vistazo" title="Inicio" />
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </PageShell>
  );
}

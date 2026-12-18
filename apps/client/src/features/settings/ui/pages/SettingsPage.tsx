import { Activity } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { AssistantSettingsCard } from '../widgets/AssistantSettingsCard';

export function SettingsPage(): React.JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-bold text-2xl">Ajustes</h1>
          <p className="text-muted-foreground text-sm">
            Configuración del panel.
          </p>
        </div>
        {/* Out of the menu on purpose: only whoever runs the panel needs it. */}
        <Link
          href="/marketing/settings/status"
          className="inline-flex items-center gap-1.5 text-muted-foreground text-sm hover:text-foreground"
        >
          <Activity aria-hidden="true" className="size-4" />
          Estado del sistema
        </Link>
      </header>
      <AssistantSettingsCard />
    </div>
  );
}

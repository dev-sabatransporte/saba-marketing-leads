import React from 'react';
import { PageHeader } from '@/shared/ui/components/PageHeader';
import { PageShell } from '@/shared/ui/components/PageShell';
import { BulkSmsAudience } from '../widgets/BulkSmsAudience';
import { BulkSmsCampaignsList } from '../widgets/BulkSmsCampaignsList';
import { BulkSmsSampleCard } from '../widgets/BulkSmsSampleCard';

export function BulkSmsPage({
  composer,
}: {
  /** Only for whoever can send: the route decides. */
  composer: React.ReactNode;
}): React.JSX.Element {
  return (
    <PageShell>
      <PageHeader
        subtitle="Un SMS a todos los clientes con moto entregada, y cómo le fue a cada campaña."
        title="SMS masivo"
      />
      <div className="flex flex-col gap-4">
        <BulkSmsAudience />
        <div className="flex flex-wrap items-start gap-4">
          {composer}
          <BulkSmsSampleCard />
        </div>
        <BulkSmsCampaignsList />
      </div>
    </PageShell>
  );
}

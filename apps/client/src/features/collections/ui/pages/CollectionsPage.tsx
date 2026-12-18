import { Clock } from 'lucide-react';
import React from 'react';
import { EmptyState } from '@/shared/ui/components/EmptyState';
import { PageHeader } from '@/shared/ui/components/PageHeader';
import { PageShell } from '@/shared/ui/components/PageShell';

/** Collections has no screens yet: they arrive with the payment reminders epic. */
export function CollectionsPage(): React.JSX.Element {
  return (
    <PageShell>
      <PageHeader
        subtitle="Recordatorios de pago y seguimiento"
        title="Cobranza"
      />
      <EmptyState
        description="Aquí vivirán las pantallas de Cobranza."
        icon={Clock}
        title="Próximamente"
      />
    </PageShell>
  );
}

import { Wallet } from 'lucide-react';
import React from 'react';
import { SectionCard } from '../components/SectionCard';

/** No figures yet: they arrive with the payment reminders epic. */
export function CollectionsCard(): React.JSX.Element {
  return (
    <SectionCard
      description="Recordatorios de pago y seguimiento"
      href="/collections"
      icon={Wallet}
      title="Cobranza"
    />
  );
}

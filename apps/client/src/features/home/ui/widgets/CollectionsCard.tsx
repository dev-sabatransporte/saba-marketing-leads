import { Wallet } from 'lucide-react';
import React from 'react';
import { SectionCard } from '../components/SectionCard';

/** `children`: its figures. */
export function CollectionsCard({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <SectionCard
      description="Recordatorios de pago y seguimiento"
      href="/collections"
      icon={Wallet}
      title="Cobranza"
    >
      {children}
    </SectionCard>
  );
}

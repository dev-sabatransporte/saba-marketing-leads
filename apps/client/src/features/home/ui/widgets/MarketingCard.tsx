import { MessageSquare } from 'lucide-react';
import React from 'react';
import { SectionCard } from '../components/SectionCard';
import { InboxIndicators } from './InboxIndicators';

/** `children`: figures only some people see (the assistant's, today). */
export function MarketingCard({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <SectionCard
      description="Chats de WhatsApp, leads y asistente"
      href="/marketing/chats"
      icon={MessageSquare}
      title="Mercadeo"
    >
      <InboxIndicators />
      {children}
    </SectionCard>
  );
}

'use client';

import { cn } from '@repo/ui/lib/utils';
import React from 'react';
import type { SmsReminderRule } from '../../domain/smsReminders.model';
import { SmsSendsList } from './SmsSendsList';
import { UpcomingSmsList } from './UpcomingSmsList';

const VIEWS = [
  { id: 'sent', label: 'Enviados' },
  { id: 'upcoming', label: 'Por enviar' },
] as const;

/** What already went out, or who gets the chosen stage today. */
export function SmsSendTabs({
  rule,
  channelEnabled,
}: {
  rule: SmsReminderRule;
  channelEnabled: boolean;
}): React.JSX.Element {
  const [view, setView] = React.useState<(typeof VIEWS)[number]['id']>('sent');

  return (
    <section aria-label="Envíos" className="flex flex-col gap-3">
      <div className="flex gap-1 self-start rounded-lg bg-muted p-1">
        {VIEWS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn(
              'cursor-pointer rounded-md px-2.5 py-1 font-medium text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
              view === id ? 'bg-card shadow-sm' : 'text-muted-foreground'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'sent' ? (
        <SmsSendsList />
      ) : (
        <UpcomingSmsList
          key={rule.slug}
          rule={rule}
          channelEnabled={channelEnabled}
        />
      )}
    </section>
  );
}

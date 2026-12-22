'use client';

import { cn } from '@repo/ui/lib/utils';
import React from 'react';
import type {
  ReminderChannel,
  ReminderRule,
} from '../../domain/reminders.model';
import { ReminderSendsList } from './ReminderSendsList';
import { UpcomingRemindersList } from './UpcomingRemindersList';

const VIEWS = [
  { id: 'sent', label: 'Enviados' },
  { id: 'upcoming', label: 'Por enviar' },
] as const;

/** What already went out, or who gets the chosen stage today. */
export function ReminderSendTabs({
  channel,
  rule,
  channelEnabled,
}: {
  channel: ReminderChannel;
  rule: ReminderRule;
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
        <ReminderSendsList channel={channel} />
      ) : (
        <UpcomingRemindersList
          key={rule.slug}
          channel={channel}
          rule={rule}
          channelEnabled={channelEnabled}
        />
      )}
    </section>
  );
}

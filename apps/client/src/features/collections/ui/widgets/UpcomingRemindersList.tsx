'use client';

import React from 'react';
import { useUpcomingReminders } from '../../application/queries/useUpcomingReminders.query';
import { describeUpcoming } from '../../domain/reminderSends.model';
import type {
  ReminderChannel,
  ReminderRule,
} from '../../domain/reminders.model';
import { CHANNEL_TEXTS } from '../channelTexts';
import { ReminderListCard } from '../components/ReminderListCard';
import { UpcomingReminderRow } from '../components/UpcomingReminderRow';

function whyEmpty(
  name: string,
  channelEnabled: boolean,
  stageEnabled: boolean
): string {
  if (!channelEnabled) return `El servicio ${name} está apagado.`;
  if (!stageEnabled) return 'Esta etapa está apagada.';
  return 'Hoy nadie debe recibir este recordatorio, o ya se envió.';
}

/** Mount it with the slug as `key`: the page is of one stage. */
export function UpcomingRemindersList({
  channel,
  rule,
  channelEnabled,
}: {
  channel: ReminderChannel;
  rule: ReminderRule;
  channelEnabled: boolean;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const { data: upcoming, error } = useUpcomingReminders(
    channel,
    rule.slug,
    page
  );
  const texts = CHANNEL_TEXTS[channel];
  const goesOut = channelEnabled && rule.enabled;

  return (
    <ReminderListCard
      title={`Por enviar · ${rule.label}`}
      description={
        upcoming && goesOut
          ? describeUpcoming(upcoming, rule.sendTime, texts.contactName)
          : undefined
      }
      columns={[
        'Cliente',
        texts.upcomingColumn,
        'Destinatario',
        'Cuota',
        'Vence',
      ]}
      pluralName={texts.plural}
      total={upcoming?.total}
      page={page}
      onPageChange={setPage}
      error={error}
      empty={{
        title: 'Nadie pendiente en esta etapa',
        description: whyEmpty(texts.name, channelEnabled, rule.enabled),
      }}
    >
      {upcoming?.items.map((reminder) => (
        <UpcomingReminderRow key={reminder.id} reminder={reminder} />
      ))}
    </ReminderListCard>
  );
}

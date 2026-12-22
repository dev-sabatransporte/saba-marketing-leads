'use client';

import React from 'react';
import { useReminderSends } from '../../application/queries/useReminderSends.query';
import type { ReminderChannel } from '../../domain/reminders.model';
import { CHANNEL_TEXTS } from '../channelTexts';
import { ReminderListCard } from '../components/ReminderListCard';
import { ReminderSendRow } from '../components/ReminderSendRow';

/** Every reminder of the channel, whatever the chosen stage. */
export function ReminderSendsList({
  channel,
}: {
  channel: ReminderChannel;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const { data: sends, error } = useReminderSends(channel, page);

  const texts = CHANNEL_TEXTS[channel];

  return (
    <ReminderListCard
      title={texts.sentTitle}
      columns={['Cliente', texts.sentColumn, 'Fecha de envío', 'Estado']}
      pluralName={texts.plural}
      total={sends?.total}
      page={page}
      onPageChange={setPage}
      error={error}
      empty={{
        title: 'Sin envíos registrados',
        description: 'Cuando salgan recordatorios, aparecerán aquí.',
      }}
    >
      {sends?.items.map((send) => (
        <ReminderSendRow key={send.id} send={send} />
      ))}
    </ReminderListCard>
  );
}

'use client';

import React from 'react';
import { useReminderSends } from '../../application/queries/useReminderSends.query';
import {
  hasFilters,
  type ReminderSendsFilters,
} from '../../domain/reminderSends.model';
import type { ReminderChannel } from '../../domain/reminders.model';
import { CHANNEL_TEXTS } from '../channelTexts';
import { ReminderListCard } from '../components/ReminderListCard';
import { ReminderSendRow } from '../components/ReminderSendRow';
import { ReminderSendsFiltersForm } from '../components/ReminderSendsFiltersForm';

/** Every reminder of the channel, whatever the chosen stage. */
export function ReminderSendsList({
  channel,
}: {
  channel: ReminderChannel;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const [filters, setFilters] = React.useState<ReminderSendsFilters>({});
  const { data: sends, error } = useReminderSends(channel, page, filters);

  const texts = CHANNEL_TEXTS[channel];

  function applyFilters(chosen: ReminderSendsFilters): void {
    setFilters(chosen);
    setPage(1);
  }

  return (
    <ReminderListCard
      title={texts.sentTitle}
      columns={['Cliente', texts.sentColumn, 'Fecha de envío', 'Estado']}
      pluralName={texts.plural}
      total={sends?.total}
      page={page}
      onPageChange={setPage}
      error={error}
      filters={
        <ReminderSendsFiltersForm applied={filters} onApply={applyFilters} />
      }
      empty={
        hasFilters(filters)
          ? {
              title: 'Ningún envío con esos filtros',
              description: 'Prueba con otras fechas u otro estado.',
            }
          : {
              title: 'Sin envíos registrados',
              description: 'Cuando salgan recordatorios, aparecerán aquí.',
            }
      }
    >
      {sends?.items.map((send) => (
        <ReminderSendRow key={send.id} send={send} />
      ))}
    </ReminderListCard>
  );
}

'use client';

import { Button } from '@repo/ui/components/button';
import { TableCell } from '@repo/ui/components/table';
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
import { CustomerSendsDialog } from './CustomerSendsDialog';

/** Every reminder of the channel, whatever the chosen stage. */
export function ReminderSendsList({
  channel,
}: {
  channel: ReminderChannel;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const [filters, setFilters] = React.useState<ReminderSendsFilters>({});
  const [customer, setCustomer] = React.useState<{
    applicationId: string;
    name: string;
  }>();
  const { data: sends, error } = useReminderSends(channel, page, filters);

  const texts = CHANNEL_TEXTS[channel];

  function applyFilters(chosen: ReminderSendsFilters): void {
    setFilters(chosen);
    setPage(1);
  }

  return (
    <>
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
        {sends?.items.map((send) => {
          const { applicationId } = send;
          const name = send.clientName ?? 'Cliente sin nombre';
          return (
            <ReminderSendRow key={send.id} send={send}>
              <TableCell className="font-medium">
                {applicationId ? (
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto whitespace-normal p-0 text-left"
                    title="Ver todos sus envíos"
                    onClick={() => setCustomer({ applicationId, name })}
                  >
                    {name}
                  </Button>
                ) : (
                  name
                )}
              </TableCell>
            </ReminderSendRow>
          );
        })}
      </ReminderListCard>
      {customer && (
        <CustomerSendsDialog
          {...customer}
          onClose={() => setCustomer(undefined)}
        />
      )}
    </>
  );
}

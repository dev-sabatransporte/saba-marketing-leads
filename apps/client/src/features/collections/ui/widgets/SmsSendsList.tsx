'use client';

import React from 'react';
import { useSmsSends } from '../../application/queries/useSmsSends.query';
import { SmsListCard } from '../components/SmsListCard';
import { SmsSendRow } from '../components/SmsSendRow';

const COLUMNS = ['Cliente', 'Mensaje enviado', 'Fecha de envío', 'Estado'];

/** Every reminder of the channel, whatever the chosen stage. */
export function SmsSendsList(): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const { data: sends, error } = useSmsSends(page);

  return (
    <SmsListCard
      title="SMS enviados"
      columns={COLUMNS}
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
        <SmsSendRow key={send.id} send={send} />
      ))}
    </SmsListCard>
  );
}

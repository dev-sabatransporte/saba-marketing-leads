'use client';

import React from 'react';
import { useUpcomingSms } from '../../application/queries/useUpcomingSms.query';
import { describeUpcoming } from '../../domain/smsReminderSends.model';
import type { SmsReminderRule } from '../../domain/smsReminders.model';
import { SmsListCard } from '../components/SmsListCard';
import { UpcomingSmsRow } from '../components/UpcomingSmsRow';

const COLUMNS = [
  'Cliente',
  'Mensaje a enviar',
  'Destinatario',
  'Cuota',
  'Vence',
];

function whyEmpty(channelEnabled: boolean, stageEnabled: boolean): string {
  if (!channelEnabled) return 'El servicio SMS está apagado.';
  if (!stageEnabled) return 'Esta etapa está apagada.';
  return 'Hoy nadie debe recibir este recordatorio, o ya se envió.';
}

/** Mount it with the slug as `key`: the page is of one stage. */
export function UpcomingSmsList({
  rule,
  channelEnabled,
}: {
  rule: SmsReminderRule;
  channelEnabled: boolean;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const { data: upcoming, error } = useUpcomingSms(rule.slug, page);
  const goesOut = channelEnabled && rule.enabled;

  return (
    <SmsListCard
      title={`Por enviar · ${rule.label}`}
      description={
        upcoming && goesOut
          ? describeUpcoming(upcoming, rule.sendTime)
          : undefined
      }
      columns={COLUMNS}
      total={upcoming?.total}
      page={page}
      onPageChange={setPage}
      error={error}
      empty={{
        title: 'Nadie pendiente en esta etapa',
        description: whyEmpty(channelEnabled, rule.enabled),
      }}
    >
      {upcoming?.items.map((reminder) => (
        <UpcomingSmsRow key={reminder.id} reminder={reminder} />
      ))}
    </SmsListCard>
  );
}

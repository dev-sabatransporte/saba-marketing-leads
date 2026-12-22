'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog';
import { TableCell } from '@repo/ui/components/table';
import React from 'react';
import { useCustomerSends } from '../../application/queries/useCustomerSends.query';
import { CHANNEL_TEXTS } from '../channelTexts';
import { ReminderListCard } from '../components/ReminderListCard';
import { ReminderSendRow } from '../components/ReminderSendRow';

/** Every reminder of one customer, in the three channels. Mount it to open it. */
export function CustomerSendsDialog({
  applicationId,
  name,
  onClose,
}: {
  applicationId: string;
  name: string;
  onClose: () => void;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const { data: sends, error } = useCustomerSends(applicationId, page);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-4xl grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            Recordatorios de pago por SMS, email y push, del más nuevo al más
            viejo.
          </DialogDescription>
        </DialogHeader>
        <ReminderListCard
          title="Envíos del cliente"
          columns={['Canal', 'Etapa', 'Envío', 'Fecha de envío', 'Estado']}
          pluralName="envíos"
          total={sends?.total}
          page={page}
          onPageChange={setPage}
          error={error}
          empty={{
            title: 'Sin envíos registrados',
            description: 'Este cliente aún no tiene recordatorios enviados.',
          }}
        >
          {sends?.items.map((send) => (
            <ReminderSendRow key={send.id} send={send}>
              <TableCell>{CHANNEL_TEXTS[send.channel].label}</TableCell>
              <TableCell>{send.stageLabel ?? '—'}</TableCell>
            </ReminderSendRow>
          ))}
        </ReminderListCard>
      </DialogContent>
    </Dialog>
  );
}

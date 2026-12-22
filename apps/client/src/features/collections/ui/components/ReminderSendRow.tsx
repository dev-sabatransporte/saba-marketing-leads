import { TableCell, TableRow } from '@repo/ui/components/table';
import React from 'react';
import { Pill } from '@/shared/ui/components/Pill';
import {
  formatSentAt,
  type ReminderSend,
} from '../../domain/reminderSends.model';

export function ReminderSendRow({
  send,
}: {
  send: ReminderSend;
}): React.JSX.Element {
  return (
    <TableRow>
      <TableCell className="font-medium">{send.clientName ?? '—'}</TableCell>
      <TableCell className="max-w-md">
        <div className="break-words">
          {send.recipient ?? send.message ?? '—'}
        </div>
        {send.messageRebuilt && !send.recipient && (
          <div className="text-muted-foreground text-xs">
            {`Texto armado con la plantilla actual${send.installmentNumber === null ? '' : ` · cuota #${send.installmentNumber}`}`}
          </div>
        )}
        {send.error && (
          <div className="break-words text-destructive text-xs">
            {send.error}
          </div>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {formatSentAt(send.sentAt)}
      </TableCell>
      <TableCell>
        {send.status === 'sent' ? (
          <Pill tone="active">Enviado</Pill>
        ) : (
          <Pill tone="failed">Fallido</Pill>
        )}
      </TableCell>
    </TableRow>
  );
}

import { TableCell, TableRow } from '@repo/ui/components/table';
import React from 'react';
import { Pill } from '@/shared/ui/components/Pill';
import {
  formatSentAt,
  type ReminderSend,
} from '../../domain/reminderSends.model';

/** What went out, when and how it ended, after the first cells of each table. */
export function ReminderSendRow({
  send,
  children,
}: {
  send: ReminderSend;
  /** The first cells. */
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <TableRow>
      {children}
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

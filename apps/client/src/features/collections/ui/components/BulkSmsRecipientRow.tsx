import { TableCell, TableRow } from '@repo/ui/components/table';
import React from 'react';
import { Pill, type PillTone } from '@/shared/ui/components/Pill';
import {
  type BulkSmsRecipient,
  describeFailure,
} from '../../domain/bulkSms.model';
import { formatSentAt } from '../../domain/reminderSends.model';

const STATUS: Record<
  BulkSmsRecipient['status'],
  { label: string; tone: PillTone }
> = {
  pending: { label: 'Pendiente', tone: 'inactive' },
  sent: { label: 'Enviado', tone: 'active' },
  failed: { label: 'Fallido', tone: 'failed' },
  skipped: { label: 'Omitido', tone: 'inactive' },
};

export function BulkSmsRecipientRow({
  recipient,
}: {
  recipient: BulkSmsRecipient;
}): React.JSX.Element {
  const { label, tone } = STATUS[recipient.status];
  return (
    <TableRow>
      <TableCell className="font-medium">
        {recipient.clientName ?? 'Cliente sin nombre'}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {recipient.phone ?? '—'}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {formatSentAt(recipient.createdAt)}
      </TableCell>
      <TableCell>
        <Pill tone={tone}>{label}</Pill>
      </TableCell>
      <TableCell className="max-w-xs whitespace-normal break-words text-muted-foreground text-xs">
        {describeFailure(recipient) ?? '—'}
      </TableCell>
    </TableRow>
  );
}

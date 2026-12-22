import { TableCell, TableRow } from '@repo/ui/components/table';
import React from 'react';
import {
  formatDay,
  type UpcomingSmsReminder,
} from '../../domain/smsReminderSends.model';

export function UpcomingSmsRow({
  reminder,
}: {
  reminder: UpcomingSmsReminder;
}): React.JSX.Element {
  const { clientName, message, recipient, installmentNumber, dueDate } =
    reminder;
  return (
    <TableRow>
      <TableCell className="font-medium">{clientName ?? '—'}</TableCell>
      <TableCell className="max-w-md break-words">{message ?? '—'}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {recipient ?? '—'}
      </TableCell>
      <TableCell className="tabular-nums">
        {installmentNumber === null ? '—' : `#${installmentNumber}`}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {dueDate ? formatDay(dueDate) : '—'}
      </TableCell>
    </TableRow>
  );
}

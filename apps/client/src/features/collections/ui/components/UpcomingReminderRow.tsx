import { TableCell, TableRow } from '@repo/ui/components/table';
import React from 'react';
import {
  describeRecipient,
  formatDay,
  type UpcomingReminder,
} from '../../domain/reminderSends.model';

export function UpcomingReminderRow({
  reminder,
}: {
  reminder: UpcomingReminder;
}): React.JSX.Element {
  const { clientName, message, intro, installmentNumber, dueDate } = reminder;
  return (
    <TableRow>
      <TableCell className="font-medium">{clientName ?? '—'}</TableCell>
      <TableCell className="max-w-md">
        <div className="break-words">{message ?? '—'}</div>
        {intro && (
          <div className="truncate text-muted-foreground text-xs">{intro}</div>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {describeRecipient(reminder)}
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

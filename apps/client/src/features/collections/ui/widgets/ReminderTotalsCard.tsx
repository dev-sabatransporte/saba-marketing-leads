'use client';

import { Card } from '@repo/ui/components/card';
import { CircleCheck, CircleX } from 'lucide-react';
import React from 'react';
import { useReminderTotals } from '../../application/queries/useReminderTotals.query';
import type { ReminderTotals } from '../../domain/reminderSends.model';
import type { ReminderTotalsChannel } from '../../domain/reminders.model';
import { Figure } from '../components/Figure';

const TITLES: Record<ReminderTotalsChannel, { sent: string; failed: string }> =
  {
    sms: { sent: 'SMS enviados', failed: 'SMS fallidos' },
    push: { sent: 'Push enviadas', failed: 'Push fallidas' },
  };

export function ReminderTotalsCard({
  channel,
}: {
  channel: ReminderTotalsChannel;
}): React.JSX.Element {
  const { data: totals, isError } = useReminderTotals(channel);

  function show(status: keyof ReminderTotals): string {
    if (totals) return totals[status].toLocaleString('es-VE');
    return isError ? 'No disponible' : '…';
  }

  return (
    <Card className="py-0">
      <dl className="grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <Figure
          hint="Total histórico"
          title={TITLES[channel].sent}
          value={show('sent')}
          dot="bg-success-600"
          icon={CircleCheck}
        />
        <Figure
          hint="Total histórico"
          title={TITLES[channel].failed}
          value={show('failed')}
          dot="bg-destructive"
          icon={CircleX}
        />
      </dl>
    </Card>
  );
}

'use client';

import { Card } from '@repo/ui/components/card';
import { CircleCheck, CircleX } from 'lucide-react';
import React from 'react';
import { useSmsTotals } from '../../application/queries/useSmsTotals.query';
import type { SmsReminderTotals } from '../../domain/smsReminderSends.model';
import { SmsTotal } from '../components/SmsTotal';

export function SmsTotals(): React.JSX.Element {
  const { data: totals, isError } = useSmsTotals();

  function show(status: keyof SmsReminderTotals): string {
    if (totals) return totals[status].toLocaleString('es-VE');
    return isError ? 'No disponible' : '…';
  }

  return (
    <Card className="py-0">
      <dl className="grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <SmsTotal
          title="SMS enviados"
          value={show('sent')}
          dot="bg-success-600"
          icon={CircleCheck}
        />
        <SmsTotal
          title="SMS fallidos"
          value={show('failed')}
          dot="bg-destructive"
          icon={CircleX}
        />
      </dl>
    </Card>
  );
}

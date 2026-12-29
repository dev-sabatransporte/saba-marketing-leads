'use client';

import { Card } from '@repo/ui/components/card';
import { Phone, PhoneOff, Users } from 'lucide-react';
import React from 'react';
import { AlertBanner } from '@/shared/ui/components/form/AlertBanner';
import { useBulkSmsPreview } from '../../application/queries/useBulkSmsPreview.query';
import { formatCount } from '../../domain/bulkSms.model';
import { Figure } from '../components/Figure';

/** How many customers a bulk SMS goes to. */
export function BulkSmsAudience(): React.JSX.Element {
  const { data: audience, error } = useBulkSmsPreview();

  function show(count: number | undefined): string {
    if (count !== undefined) return formatCount(count);
    return error ? 'No disponible' : '…';
  }

  return (
    <div>
      {error && <AlertBanner message={error.message} />}
      <Card className="py-0">
        <dl className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Figure
            title="Entregadas"
            value={show(audience?.total)}
            hint="Clientes con moto entregada"
            dot="bg-primary"
            icon={Users}
          />
          <Figure
            title="Con teléfono"
            value={show(audience?.withPhone)}
            hint="Recibirán el SMS"
            dot="bg-success-600"
            icon={Phone}
          />
          <Figure
            title="Sin teléfono"
            value={show(audience?.withoutPhone)}
            hint="Quedarán como omitidos"
            dot="bg-muted-foreground"
            icon={PhoneOff}
          />
        </dl>
      </Card>
    </div>
  );
}

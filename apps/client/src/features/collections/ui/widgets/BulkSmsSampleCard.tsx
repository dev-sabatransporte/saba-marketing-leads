'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import React from 'react';
import { useBulkSmsPreview } from '../../application/queries/useBulkSmsPreview.query';

/** A few of the customers it goes to; nothing without them. */
export function BulkSmsSampleCard(): React.JSX.Element | null {
  const { data: audience } = useBulkSmsPreview();
  if (!audience?.sample.length) return null;

  return (
    <Card className="min-w-72 flex-1 gap-0 overflow-hidden py-0">
      <CardHeader className="border-b px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">Muestra de destinatarios</CardTitle>
        <CardDescription className="text-xs">
          {`${audience.sample.length} de los clientes con moto entregada.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-4 py-2">
        <ul aria-label="Muestra de destinatarios" className="divide-y text-sm">
          {audience.sample.map(({ applicationId, clientName, phone }) => (
            <li
              key={applicationId}
              className="flex items-center justify-between gap-3 py-1.5"
            >
              <span className="min-w-0 truncate">
                {clientName ?? 'Cliente sin nombre'}
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {phone ?? 'Sin teléfono'}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

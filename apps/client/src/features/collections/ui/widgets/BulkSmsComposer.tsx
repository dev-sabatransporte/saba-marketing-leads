'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import React from 'react';
import { useStartBulkSms } from '../../application/mutations/useStartBulkSms.mutation';
import { useBulkSmsCampaigns } from '../../application/queries/useBulkSmsCampaigns.query';
import { useBulkSmsPreview } from '../../application/queries/useBulkSmsPreview.query';
import { isInProgress } from '../../domain/bulkSms.model';
import { BulkSmsConfirmDialog } from '../components/BulkSmsConfirmDialog';
import { BulkSmsForm } from '../components/BulkSmsForm';
import { ChangeError } from '../components/ChangeError';

/** Writes and starts a bulk SMS. Only for whoever has `collections:bulk_sms`. */
export function BulkSmsComposer(): React.JSX.Element {
  const { data: audience, refetch: recountAudience } = useBulkSmsPreview();
  const { data: campaigns } = useBulkSmsCampaigns(1);
  const { start, isStarting, isStarted, error } = useStartBulkSms();
  /** Waiting for confirmation. */
  const [message, setMessage] = React.useState<string>();
  /** A new form after each send, so the same text is not sent twice by accident. */
  const [sends, setSends] = React.useState(0);

  function askToConfirm(text: string): void {
    setMessage(text);
    // The number to confirm has to be today's, not the one of when the page opened.
    void recountAudience();
  }

  async function confirm(confirmed: string): Promise<void> {
    try {
      await start(confirmed);
      setSends((count) => count + 1);
    } catch {
      // Shown from the mutation state; the text stays in the form.
    }
    setMessage(undefined);
  }

  return (
    <Card className="min-w-80 flex-[2] gap-0 overflow-hidden py-0">
      <CardHeader className="border-b px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">Nuevo envío</CardTitle>
        <CardDescription className="text-xs">
          Sale sin acentos ni símbolos especiales, a todos los clientes con moto
          entregada.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 p-4">
        <BulkSmsForm
          key={sends}
          canSend={(audience?.withPhone ?? 0) > 0}
          onSubmit={askToConfirm}
        />
        {isStarted && (
          <p role="status" className="text-muted-foreground text-sm">
            Envío iniciado. Su avance aparece en la lista de campañas.
          </p>
        )}
        <ChangeError error={error} />
        {error && (
          <p className="text-sm">
            Revisa la lista de campañas antes de repetirlo: si el envío llegó a
            empezar, los clientes lo recibirían dos veces.
          </p>
        )}
      </CardContent>
      {message !== undefined && audience && (
        <BulkSmsConfirmDialog
          message={message}
          audience={audience}
          otherInProgress={campaigns?.items.some(isInProgress) ?? false}
          isStarting={isStarting}
          onConfirm={() => void confirm(message)}
          onCancel={() => setMessage(undefined)}
        />
      )}
    </Card>
  );
}

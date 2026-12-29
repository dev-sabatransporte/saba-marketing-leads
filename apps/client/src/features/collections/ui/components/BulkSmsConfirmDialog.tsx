'use client';

import { Button } from '@repo/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog';
import { Loader2 } from 'lucide-react';
import React from 'react';
import { AlertBanner } from '@/shared/ui/components/form/AlertBanner';
import {
  type BulkSmsPreview,
  formatCustomers,
} from '../../domain/bulkSms.model';

/** The last step before texting every customer. Mount it to open it. */
export function BulkSmsConfirmDialog({
  message,
  audience: { withPhone, withoutPhone },
  otherInProgress,
  isStarting,
  onConfirm,
  onCancel,
}: {
  /** As it will go out. */
  message: string;
  audience: Pick<BulkSmsPreview, 'withPhone' | 'withoutPhone'>;
  /** Another campaign is still being sent: this one may be a repeat. */
  otherInProgress: boolean;
  isStarting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}): React.JSX.Element {
  return (
    // While it starts it cannot be closed: it would look cancelled.
    <Dialog open onOpenChange={(open) => !open && !isStarting && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{`¿Enviar este SMS a ${formatCustomers(withPhone)}?`}</DialogTitle>
          <DialogDescription>
            {`Una vez que empieza no se puede detener ni deshacer.${withoutPhone > 0 ? ` ${formatCustomers(withoutPhone)} sin teléfono no lo recibirán.` : ''}`}
          </DialogDescription>
        </DialogHeader>
        {otherInProgress && (
          <AlertBanner
            message="Ya hay otra campaña enviándose. Si continúas, los clientes recibirán las dos."
            variant="warning"
          />
        )}
        <p className="break-words rounded-md border bg-muted px-3 py-2 text-sm">
          {message}
        </p>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={isStarting}
            onClick={onCancel}
          >
            Cancelar
          </Button>
          <Button type="button" disabled={isStarting} onClick={onConfirm}>
            {isStarting && <Loader2 className="animate-spin" />}
            {`Enviar a ${formatCustomers(withPhone)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

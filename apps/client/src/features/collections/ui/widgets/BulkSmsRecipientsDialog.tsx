'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog';
import React from 'react';
import { useBulkSmsRecipients } from '../../application/queries/useBulkSmsRecipients.query';
import {
  type BulkSmsRecipientsFilters,
  describeProgress,
  describeResults,
} from '../../domain/bulkSms.model';
import { BulkSmsRecipientRow } from '../components/BulkSmsRecipientRow';
import { BulkSmsRecipientsFiltersForm } from '../components/BulkSmsRecipientsFiltersForm';
import { PagedListCard } from '../components/PagedListCard';

/** How each customer of one campaign ended up. Mount it to open it. */
export function BulkSmsRecipientsDialog({
  campaignId,
  onClose,
}: {
  campaignId: string;
  onClose: () => void;
}): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const [filters, setFilters] = React.useState<BulkSmsRecipientsFilters>({});
  const { data: recipients, error } = useBulkSmsRecipients(
    campaignId,
    page,
    filters
  );
  const campaign = recipients?.campaign;
  const isFiltered = Boolean(filters.status || filters.search);

  function applyFilters(chosen: BulkSmsRecipientsFilters): void {
    setFilters(chosen);
    setPage(1);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-4xl grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Destinatarios de la campaña</DialogTitle>
          <DialogDescription className="break-words">
            {campaign?.message ?? 'Cargando…'}
          </DialogDescription>
        </DialogHeader>
        {campaign && (
          <p className="text-sm tabular-nums">
            {`${describeProgress(campaign)} · ${describeResults(campaign)}`}
          </p>
        )}
        <PagedListCard
          title="Destinatarios"
          columns={['Cliente', 'Teléfono', 'Fecha', 'Estado', 'Motivo']}
          pluralName="destinatarios"
          total={recipients?.total}
          page={page}
          onPageChange={setPage}
          error={error}
          filters={
            <BulkSmsRecipientsFiltersForm
              isFiltered={isFiltered}
              onApply={applyFilters}
            />
          }
          empty={
            isFiltered
              ? {
                  title: 'Ningún destinatario con esos filtros',
                  description: 'Prueba con otra búsqueda u otro estado.',
                }
              : {
                  title: 'Sin destinatarios todavía',
                  description: 'Aparecen a medida que se envía la campaña.',
                }
          }
        >
          {recipients?.items.map((recipient) => (
            <BulkSmsRecipientRow key={recipient.id} recipient={recipient} />
          ))}
        </PagedListCard>
      </DialogContent>
    </Dialog>
  );
}

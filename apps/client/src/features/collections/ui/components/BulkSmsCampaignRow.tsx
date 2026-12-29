import { Button } from '@repo/ui/components/button';
import { TableCell, TableRow } from '@repo/ui/components/table';
import React from 'react';
import { Pill, type PillTone } from '@/shared/ui/components/Pill';
import {
  type BulkSmsCampaign,
  describeProgress,
  describeResults,
} from '../../domain/bulkSms.model';
import { formatSentAt } from '../../domain/reminderSends.model';

const STATUS: Record<
  BulkSmsCampaign['status'],
  { label: string; tone: PillTone }
> = {
  pending: { label: 'Pendiente', tone: 'inactive' },
  running: { label: 'Enviando', tone: 'internal' },
  completed: { label: 'Completada', tone: 'active' },
  failed: { label: 'Interrumpida', tone: 'failed' },
};

export function BulkSmsCampaignRow({
  campaign,
  onOpen,
}: {
  campaign: BulkSmsCampaign;
  onOpen: () => void;
}): React.JSX.Element {
  const { label, tone } = STATUS[campaign.status];
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap tabular-nums">
        {formatSentAt(campaign.createdAt)}
      </TableCell>
      <TableCell className="max-w-md whitespace-normal">
        <div className="break-words">{campaign.message}</div>
        <div className="text-muted-foreground text-xs">
          {`Por ${campaign.createdBy ?? 'alguien sin nombre registrado'}`}
        </div>
        {campaign.error && (
          <div className="break-words text-destructive text-xs">
            {campaign.error}
          </div>
        )}
      </TableCell>
      <TableCell className="tabular-nums">
        <div>{describeProgress(campaign)}</div>
        <div className="text-muted-foreground text-xs">
          {describeResults(campaign)}
        </div>
      </TableCell>
      <TableCell>
        <Pill tone={tone}>{label}</Pill>
      </TableCell>
      <TableCell>
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          onClick={onOpen}
        >
          Ver destinatarios
        </Button>
      </TableCell>
    </TableRow>
  );
}

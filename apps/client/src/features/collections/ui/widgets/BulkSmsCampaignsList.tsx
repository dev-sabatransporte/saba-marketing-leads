'use client';

import React from 'react';
import { useBulkSmsCampaigns } from '../../application/queries/useBulkSmsCampaigns.query';
import { BulkSmsCampaignRow } from '../components/BulkSmsCampaignRow';
import { PagedListCard } from '../components/PagedListCard';
import { BulkSmsRecipientsDialog } from './BulkSmsRecipientsDialog';

export function BulkSmsCampaignsList(): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  const [openId, setOpenId] = React.useState<string>();
  const { data: campaigns, error } = useBulkSmsCampaigns(page);

  return (
    <>
      <PagedListCard
        title="Campañas"
        description="De la más nueva a la más vieja. El avance se actualiza solo mientras se envía."
        columns={['Fecha', 'Mensaje', 'Avance', 'Estado', 'Detalle']}
        pluralName="campañas"
        total={campaigns?.total}
        page={page}
        onPageChange={setPage}
        error={error}
        empty={{
          title: 'Sin campañas',
          description: 'Cuando se envíe un SMS masivo, aparecerá aquí.',
        }}
      >
        {campaigns?.items.map((campaign) => (
          <BulkSmsCampaignRow
            key={campaign.id}
            campaign={campaign}
            onOpen={() => setOpenId(campaign.id)}
          />
        ))}
      </PagedListCard>
      {openId && (
        <BulkSmsRecipientsDialog
          campaignId={openId}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  );
}

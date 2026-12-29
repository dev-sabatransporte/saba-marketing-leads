import type {
  TBulkSmsCampaign,
  TBulkSmsPreview,
  TBulkSmsRecipient,
} from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';

export const bulkSmsUrl = `${BACKEND_URL}/v1/collections/bulk-sms`;

export function bulkSmsPreviewFixture(): TBulkSmsPreview {
  return {
    total: 1240,
    withPhone: 1234,
    withoutPhone: 6,
    sample: [
      {
        applicationId: 'app-1',
        clientName: 'Ana Pérez',
        phone: '584120000001',
      },
      { applicationId: 'app-2', clientName: 'Luis Paz', phone: null },
    ],
  };
}

export function bulkSmsCampaignFixture(
  changes: Partial<TBulkSmsCampaign> = {}
): TBulkSmsCampaign {
  return {
    id: 'campaign-1',
    message: 'SABA: feliz navidad',
    status: 'completed',
    total: 120,
    sent: 115,
    failed: 2,
    skipped: 3,
    error: null,
    createdBy: 'María Gil',
    createdAt: '2026-12-25T01:30:00+00:00',
    ...changes,
  };
}

export function bulkSmsRecipientsFixture(): TBulkSmsRecipient[] {
  const recipient = {
    phone: '584120000001',
    error: null,
    createdAt: '2026-12-25T01:30:05+00:00',
  };
  return [
    { ...recipient, id: 'r-1', clientName: 'Eva Sol', status: 'sent' },
    {
      ...recipient,
      id: 'r-2',
      clientName: 'Leo Mar',
      status: 'failed',
      error: 'número inválido',
    },
    {
      ...recipient,
      id: 'r-3',
      clientName: 'Iris Luz',
      phone: null,
      status: 'skipped',
      error: 'Missing phone',
    },
  ];
}

export const bulkSmsHandlers = [
  http.get(`${bulkSmsUrl}/preview`, () =>
    HttpResponse.json({ success: true, data: bulkSmsPreviewFixture() })
  ),
  http.get(`${bulkSmsUrl}/campaigns`, () =>
    HttpResponse.json({
      success: true,
      data: { total: 1, items: [bulkSmsCampaignFixture()] },
    })
  ),
  http.get(`${bulkSmsUrl}/campaigns/:campaignId/recipients`, () =>
    HttpResponse.json({
      success: true,
      data: {
        campaign: bulkSmsCampaignFixture(),
        total: 3,
        items: bulkSmsRecipientsFixture(),
      },
    })
  ),
];

import type {
  TBulkSmsCampaign,
  TBulkSmsCampaigns,
  TBulkSmsPreview,
  TBulkSmsRecipients,
} from '@repo/schemas';
import type {
  BulkSmsCampaign,
  BulkSmsCampaigns,
  BulkSmsPreview,
  BulkSmsRecipients,
} from '../domain/bulkSms.model';

export function toPreviewDomain(dto: TBulkSmsPreview): BulkSmsPreview {
  return {
    total: dto.total,
    withPhone: dto.withPhone,
    withoutPhone: dto.withoutPhone,
    sample: dto.sample.map((customer) => ({
      applicationId: customer.applicationId,
      clientName: customer.clientName,
      phone: customer.phone,
    })),
  };
}

function toCampaignDomain(dto: TBulkSmsCampaign): BulkSmsCampaign {
  return {
    id: dto.id,
    message: dto.message,
    status: dto.status,
    total: dto.total,
    sent: dto.sent,
    failed: dto.failed,
    skipped: dto.skipped,
    error: dto.error,
    createdBy: dto.createdBy,
    createdAt: dto.createdAt,
  };
}

export function toCampaignsDomain(dto: TBulkSmsCampaigns): BulkSmsCampaigns {
  return { total: dto.total, items: dto.items.map(toCampaignDomain) };
}

export function toRecipientsDomain(dto: TBulkSmsRecipients): BulkSmsRecipients {
  return {
    campaign: toCampaignDomain(dto.campaign),
    total: dto.total,
    items: dto.items.map((recipient) => ({
      id: recipient.id,
      clientName: recipient.clientName,
      phone: recipient.phone,
      status: recipient.status,
      error: recipient.error,
      createdAt: recipient.createdAt,
    })),
  };
}

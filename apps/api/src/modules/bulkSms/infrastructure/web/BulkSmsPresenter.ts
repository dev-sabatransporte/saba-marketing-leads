import type {
  TBulkSmsCampaignsResponse,
  TBulkSmsPreviewResponse,
  TBulkSmsRecipientsResponse,
  TStartedBulkSmsResponse,
} from '@repo/schemas';
import type {
  BulkSmsCampaigns,
  BulkSmsPreview,
  BulkSmsRecipients,
  StartedBulkSms,
} from '../../domain/BulkSms';

export function toPreviewResponse(
  preview: BulkSmsPreview
): TBulkSmsPreviewResponse {
  return { success: true, data: preview };
}

export function toStartedResponse(
  started: StartedBulkSms
): TStartedBulkSmsResponse {
  return { success: true, data: started };
}

export function toCampaignsResponse(
  campaigns: BulkSmsCampaigns
): TBulkSmsCampaignsResponse {
  return { success: true, data: campaigns };
}

export function toRecipientsResponse(
  recipients: BulkSmsRecipients
): TBulkSmsRecipientsResponse {
  return { success: true, data: recipients };
}

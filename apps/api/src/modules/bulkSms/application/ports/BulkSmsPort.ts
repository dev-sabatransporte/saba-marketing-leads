import type {
  BulkSmsCampaigns,
  BulkSmsPreview,
  BulkSmsRecipients,
  BulkSmsRecipientsFilters,
  StartedBulkSms,
} from '../../domain/BulkSms';

/**
 * Bulk SMS, owned by Saba: it knows the audience, sends and keeps the
 * campaigns. `credential` is the agent's session token: Saba validates who is
 * asking and records who started each campaign. The controller uses this port
 * directly: a use case here would only delegate.
 */
export interface BulkSmsPort {
  preview(credential: string): Promise<BulkSmsPreview>;
  /** Sends to every customer and cannot be undone. Saba goes on in the background. */
  start(message: string, credential: string): Promise<StartedBulkSms>;
  listCampaigns(page: number, credential: string): Promise<BulkSmsCampaigns>;
  listRecipients(
    campaignId: string,
    page: number,
    filters: BulkSmsRecipientsFilters,
    credential: string
  ): Promise<BulkSmsRecipients>;
}

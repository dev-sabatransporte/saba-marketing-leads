import type {
  TBulkSmsCampaigns,
  TBulkSmsPreview,
  TBulkSmsRecipients,
  TBulkSmsRecipientsFilters,
  TStartBulkSms,
  TStartedBulkSms,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: what the bulk SMS screen needs from the API. */
export interface BulkSmsApi {
  getBulkSmsPreview(): Promise<Safe<TBulkSmsPreview>>;
  startBulkSms(data: TStartBulkSms): Promise<Safe<TStartedBulkSms>>;
  getBulkSmsCampaigns(page: number): Promise<Safe<TBulkSmsCampaigns>>;
  getBulkSmsRecipients(
    campaignId: string,
    page: number,
    filters: TBulkSmsRecipientsFilters
  ): Promise<Safe<TBulkSmsRecipients>>;
}

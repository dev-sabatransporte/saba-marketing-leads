import type {
  BulkSmsCampaigns,
  BulkSmsPreview,
  BulkSmsRecipients,
  BulkSmsRecipientsFilters,
} from '../domain/bulkSms.model';
import type { BulkSmsApi } from './bulkSms.interfaces';
import {
  toCampaignsDomain,
  toPreviewDomain,
  toRecipientsDomain,
} from './bulkSms.transform';
import { unwrap } from './unwrap';

export class BulkSmsServiceClass {
  constructor(private bulkSmsApi: BulkSmsApi) {}

  async getPreview(): Promise<BulkSmsPreview> {
    return toPreviewDomain(unwrap(await this.bulkSmsApi.getBulkSmsPreview()));
  }

  async start(message: string): Promise<void> {
    unwrap(await this.bulkSmsApi.startBulkSms({ message }));
  }

  async getCampaigns(page: number): Promise<BulkSmsCampaigns> {
    return toCampaignsDomain(
      unwrap(await this.bulkSmsApi.getBulkSmsCampaigns(page))
    );
  }

  async getRecipients(
    campaignId: string,
    page: number,
    filters: BulkSmsRecipientsFilters
  ): Promise<BulkSmsRecipients> {
    return toRecipientsDomain(
      unwrap(
        await this.bulkSmsApi.getBulkSmsRecipients(campaignId, page, filters)
      )
    );
  }
}

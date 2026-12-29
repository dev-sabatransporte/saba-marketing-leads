import {
  bulkSmsCampaignsResponseSchema,
  bulkSmsPreviewResponseSchema,
  bulkSmsRecipientsResponseSchema,
  emailReminderPreviewResponseSchema,
  emailRemindersResponseSchema,
  emailReminderTemplateResponseSchema,
  pushRemindersResponseSchema,
  pushReminderTemplateResponseSchema,
  reminderChannelResponseSchema,
  reminderRuleResponseSchema,
  reminderSendsResponseSchema,
  remindersTodayResponseSchema,
  reminderTestResponseSchema,
  reminderTotalsResponseSchema,
  smsRemindersResponseSchema,
  smsReminderTemplateResponseSchema,
  startedBulkSmsResponseSchema,
  type TBulkSmsCampaigns,
  type TBulkSmsPreview,
  type TBulkSmsRecipients,
  type TBulkSmsRecipientsFilters,
  type TEmailReminderPreview,
  type TEmailReminders,
  type TEmailReminderTemplate,
  type TPreviewEmailReminder,
  type TPushReminders,
  type TPushReminderTemplate,
  type TReminderChannel,
  type TReminderChannelName,
  type TReminderRule,
  type TReminderSends,
  type TReminderSendsFilters,
  type TRemindersToday,
  type TReminderTest,
  type TReminderTotals,
  type TReminderTotalsChannel,
  type TSaveEmailReminderTemplate,
  type TSavePushReminderTemplate,
  type TSaveSmsReminderTemplate,
  type TSmsReminders,
  type TSmsReminderTemplate,
  type TStartBulkSms,
  type TStartedBulkSms,
  type TUpcomingReminders,
  type TUpdateReminderChannel,
  type TUpdateReminderRule,
  upcomingRemindersResponseSchema,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';
import type { HttpClient, HttpRequestOptions } from '../http';

/** CollectionsService — settings, test sends and history of the payment reminders, and bulk SMS. */
export class CollectionsService {
  constructor(private readonly httpClient: HttpClient) {}

  async getSmsReminders(
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminders>> {
    return await this.httpClient.get(
      this.channelPath('sms'),
      undefined,
      options,
      smsRemindersResponseSchema
    );
  }

  async updateReminderChannel(
    channel: TReminderChannelName,
    data: TUpdateReminderChannel,
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderChannel>> {
    return await this.httpClient.patch(
      this.channelPath(channel),
      data,
      undefined,
      options,
      reminderChannelResponseSchema
    );
  }

  async updateReminderRule(
    channel: TReminderChannelName,
    slug: string,
    data: TUpdateReminderRule,
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderRule>> {
    return await this.httpClient.patch(
      this.stagePath(channel, slug),
      data,
      undefined,
      options,
      reminderRuleResponseSchema
    );
  }

  async saveSmsTemplate(
    slug: string,
    data: TSaveSmsReminderTemplate,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderTemplate>> {
    return await this.httpClient.put(
      `${this.stagePath('sms', slug)}/template`,
      data,
      undefined,
      options,
      smsReminderTemplateResponseSchema
    );
  }

  async sendReminderTest(
    channel: TReminderChannelName,
    slug: string,
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderTest>> {
    return await this.httpClient.post(
      `${this.stagePath(channel, slug)}/test`,
      undefined,
      undefined,
      options,
      reminderTestResponseSchema
    );
  }

  async getReminderTotals(
    channel: TReminderTotalsChannel,
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderTotals>> {
    return await this.httpClient.get(
      `${this.channelPath(channel)}/totals`,
      undefined,
      options,
      reminderTotalsResponseSchema
    );
  }

  /** Today's sends in the three channels. */
  async getRemindersToday(
    options?: HttpRequestOptions
  ): Promise<Safe<TRemindersToday>> {
    return await this.httpClient.get(
      '/v1/collections/reminders/today',
      undefined,
      options,
      remindersTodayResponseSchema
    );
  }

  async getReminderSends(
    channel: TReminderChannelName,
    page: number,
    filters: TReminderSendsFilters = {},
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderSends>> {
    return await this.httpClient.get(
      `${this.channelPath(channel)}/sends`,
      { page, ...filters },
      options,
      reminderSendsResponseSchema
    );
  }

  /** One customer's sends, in the three channels. */
  async getCustomerReminderSends(
    applicationId: string,
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderSends>> {
    return await this.httpClient.get(
      `/v1/collections/reminders/applications/${encodeURIComponent(applicationId)}/sends`,
      { page },
      options,
      reminderSendsResponseSchema
    );
  }

  async getUpcomingReminders(
    channel: TReminderChannelName,
    slug: string,
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TUpcomingReminders>> {
    return await this.httpClient.get(
      `${this.stagePath(channel, slug)}/upcoming`,
      { page },
      options,
      upcomingRemindersResponseSchema
    );
  }

  async getEmailReminders(
    options?: HttpRequestOptions
  ): Promise<Safe<TEmailReminders>> {
    return await this.httpClient.get(
      this.channelPath('email'),
      undefined,
      options,
      emailRemindersResponseSchema
    );
  }

  async saveEmailTemplate(
    slug: string,
    data: TSaveEmailReminderTemplate,
    options?: HttpRequestOptions
  ): Promise<Safe<TEmailReminderTemplate>> {
    return await this.httpClient.put(
      `${this.stagePath('email', slug)}/template`,
      data,
      undefined,
      options,
      emailReminderTemplateResponseSchema
    );
  }

  /** Renders a draft; saves nothing. */
  async previewEmail(
    slug: string,
    data: TPreviewEmailReminder,
    options?: HttpRequestOptions
  ): Promise<Safe<TEmailReminderPreview>> {
    return await this.httpClient.post(
      `${this.stagePath('email', slug)}/preview`,
      data,
      undefined,
      options,
      emailReminderPreviewResponseSchema
    );
  }

  async getPushReminders(
    options?: HttpRequestOptions
  ): Promise<Safe<TPushReminders>> {
    return await this.httpClient.get(
      this.channelPath('push'),
      undefined,
      options,
      pushRemindersResponseSchema
    );
  }

  async savePushTemplate(
    slug: string,
    data: TSavePushReminderTemplate,
    options?: HttpRequestOptions
  ): Promise<Safe<TPushReminderTemplate>> {
    return await this.httpClient.put(
      `${this.stagePath('push', slug)}/template`,
      data,
      undefined,
      options,
      pushReminderTemplateResponseSchema
    );
  }

  async getBulkSmsPreview(
    options?: HttpRequestOptions
  ): Promise<Safe<TBulkSmsPreview>> {
    return await this.httpClient.get(
      '/v1/collections/bulk-sms/preview',
      undefined,
      options,
      bulkSmsPreviewResponseSchema
    );
  }

  /** Texts every customer with a delivered motorcycle; cannot be undone. */
  async startBulkSms(
    data: TStartBulkSms,
    options?: HttpRequestOptions
  ): Promise<Safe<TStartedBulkSms>> {
    return await this.httpClient.post(
      '/v1/collections/bulk-sms/campaigns',
      data,
      undefined,
      options,
      startedBulkSmsResponseSchema
    );
  }

  async getBulkSmsCampaigns(
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TBulkSmsCampaigns>> {
    return await this.httpClient.get(
      '/v1/collections/bulk-sms/campaigns',
      { page },
      options,
      bulkSmsCampaignsResponseSchema
    );
  }

  async getBulkSmsRecipients(
    campaignId: string,
    page: number,
    filters: TBulkSmsRecipientsFilters = {},
    options?: HttpRequestOptions
  ): Promise<Safe<TBulkSmsRecipients>> {
    return await this.httpClient.get(
      `/v1/collections/bulk-sms/campaigns/${encodeURIComponent(campaignId)}/recipients`,
      { page, ...filters },
      options,
      bulkSmsRecipientsResponseSchema
    );
  }

  private channelPath(channel: TReminderChannelName): string {
    return `/v1/collections/reminders/${channel}`;
  }

  private stagePath(channel: TReminderChannelName, slug: string): string {
    return `${this.channelPath(channel)}/stages/${encodeURIComponent(slug)}`;
  }
}

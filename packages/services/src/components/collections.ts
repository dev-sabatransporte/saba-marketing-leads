import {
  emailReminderPreviewResponseSchema,
  emailRemindersResponseSchema,
  emailReminderTemplateResponseSchema,
  reminderChannelResponseSchema,
  reminderRuleResponseSchema,
  reminderSendsResponseSchema,
  reminderTestResponseSchema,
  smsReminderChannelResponseSchema,
  smsReminderRuleResponseSchema,
  smsReminderSendsResponseSchema,
  smsRemindersResponseSchema,
  smsReminderTemplateResponseSchema,
  smsReminderTestResponseSchema,
  smsReminderTotalsResponseSchema,
  type TEmailReminderPreview,
  type TEmailReminders,
  type TEmailReminderTemplate,
  type TPreviewEmailReminder,
  type TReminderChannel,
  type TReminderChannelName,
  type TReminderRule,
  type TReminderSends,
  type TReminderTest,
  type TSaveEmailReminderTemplate,
  type TSaveSmsReminderTemplate,
  type TSmsReminderChannel,
  type TSmsReminderRule,
  type TSmsReminderSends,
  type TSmsReminders,
  type TSmsReminderTemplate,
  type TSmsReminderTest,
  type TSmsReminderTotals,
  type TUpcomingReminders,
  type TUpcomingSmsReminders,
  type TUpdateReminderChannel,
  type TUpdateReminderRule,
  type TUpdateSmsReminderChannel,
  type TUpdateSmsReminderRule,
  upcomingRemindersResponseSchema,
  upcomingSmsRemindersResponseSchema,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';
import type { HttpClient, HttpRequestOptions } from '../http';

/** CollectionsService — settings, test sends and history of the payment reminders. */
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

  async getSmsTotals(
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderTotals>> {
    return await this.httpClient.get(
      `${this.channelPath('sms')}/totals`,
      undefined,
      options,
      smsReminderTotalsResponseSchema
    );
  }

  async getReminderSends(
    channel: TReminderChannelName,
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TReminderSends>> {
    return await this.httpClient.get(
      `${this.channelPath(channel)}/sends`,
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

  async updateSmsChannel(
    data: TUpdateSmsReminderChannel,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderChannel>> {
    return await this.httpClient.patch(
      this.channelPath('sms'),
      data,
      undefined,
      options,
      smsReminderChannelResponseSchema
    );
  }

  async updateSmsRule(
    slug: string,
    data: TUpdateSmsReminderRule,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderRule>> {
    return await this.httpClient.patch(
      this.stagePath('sms', slug),
      data,
      undefined,
      options,
      smsReminderRuleResponseSchema
    );
  }

  async sendSmsTest(
    slug: string,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderTest>> {
    return await this.httpClient.post(
      `${this.stagePath('sms', slug)}/test`,
      undefined,
      undefined,
      options,
      smsReminderTestResponseSchema
    );
  }

  async getSmsSends(
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderSends>> {
    return await this.httpClient.get(
      `${this.channelPath('sms')}/sends`,
      { page },
      options,
      smsReminderSendsResponseSchema
    );
  }

  async getUpcomingSms(
    slug: string,
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TUpcomingSmsReminders>> {
    return await this.httpClient.get(
      `${this.stagePath('sms', slug)}/upcoming`,
      { page },
      options,
      upcomingSmsRemindersResponseSchema
    );
  }

  private channelPath(channel: TReminderChannelName): string {
    return `/v1/collections/reminders/${channel}`;
  }

  private stagePath(channel: TReminderChannelName, slug: string): string {
    return `${this.channelPath(channel)}/stages/${encodeURIComponent(slug)}`;
  }
}

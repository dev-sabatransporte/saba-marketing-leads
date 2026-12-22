import {
  smsReminderChannelResponseSchema,
  smsReminderRuleResponseSchema,
  smsReminderSendsResponseSchema,
  smsRemindersResponseSchema,
  smsReminderTemplateResponseSchema,
  smsReminderTestResponseSchema,
  smsReminderTotalsResponseSchema,
  type TSaveSmsReminderTemplate,
  type TSmsReminderChannel,
  type TSmsReminderRule,
  type TSmsReminderSends,
  type TSmsReminders,
  type TSmsReminderTemplate,
  type TSmsReminderTest,
  type TSmsReminderTotals,
  type TUpcomingSmsReminders,
  type TUpdateSmsReminderChannel,
  type TUpdateSmsReminderRule,
  upcomingSmsRemindersResponseSchema,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';
import type { HttpClient, HttpRequestOptions } from '../http';

/** CollectionsService — settings, test sends and history of the payment reminders. */
export class CollectionsService {
  private readonly smsPath = '/v1/collections/reminders/sms';

  constructor(private readonly httpClient: HttpClient) {}

  async getSmsReminders(
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminders>> {
    return await this.httpClient.get(
      this.smsPath,
      undefined,
      options,
      smsRemindersResponseSchema
    );
  }

  async updateSmsChannel(
    data: TUpdateSmsReminderChannel,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderChannel>> {
    return await this.httpClient.patch(
      this.smsPath,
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
      this.stagePath(slug),
      data,
      undefined,
      options,
      smsReminderRuleResponseSchema
    );
  }

  async saveSmsTemplate(
    slug: string,
    data: TSaveSmsReminderTemplate,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderTemplate>> {
    return await this.httpClient.put(
      `${this.stagePath(slug)}/template`,
      data,
      undefined,
      options,
      smsReminderTemplateResponseSchema
    );
  }

  async sendSmsTest(
    slug: string,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderTest>> {
    return await this.httpClient.post(
      `${this.stagePath(slug)}/test`,
      undefined,
      undefined,
      options,
      smsReminderTestResponseSchema
    );
  }

  async getSmsTotals(
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderTotals>> {
    return await this.httpClient.get(
      `${this.smsPath}/totals`,
      undefined,
      options,
      smsReminderTotalsResponseSchema
    );
  }

  async getSmsSends(
    page: number,
    options?: HttpRequestOptions
  ): Promise<Safe<TSmsReminderSends>> {
    return await this.httpClient.get(
      `${this.smsPath}/sends`,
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
      `${this.stagePath(slug)}/upcoming`,
      { page },
      options,
      upcomingSmsRemindersResponseSchema
    );
  }

  private stagePath(slug: string): string {
    return `${this.smsPath}/stages/${encodeURIComponent(slug)}`;
  }
}

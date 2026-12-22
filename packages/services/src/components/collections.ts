import {
  smsReminderChannelResponseSchema,
  smsReminderRuleResponseSchema,
  smsRemindersResponseSchema,
  smsReminderTemplateResponseSchema,
  smsReminderTestResponseSchema,
  type TSaveSmsReminderTemplate,
  type TSmsReminderChannel,
  type TSmsReminderRule,
  type TSmsReminders,
  type TSmsReminderTemplate,
  type TSmsReminderTest,
  type TUpdateSmsReminderChannel,
  type TUpdateSmsReminderRule,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';
import type { HttpClient, HttpRequestOptions } from '../http';

/** CollectionsService — settings and test sends of the payment reminders. */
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

  private stagePath(slug: string): string {
    return `${this.smsPath}/stages/${encodeURIComponent(slug)}`;
  }
}

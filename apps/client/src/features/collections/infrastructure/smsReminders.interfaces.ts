import type {
  TSaveSmsReminderTemplate,
  TSmsReminderChannel,
  TSmsReminderRule,
  TSmsReminders,
  TSmsReminderTemplate,
  TSmsReminderTest,
  TUpdateSmsReminderChannel,
  TUpdateSmsReminderRule,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: the only thing this feature needs from the API. */
export interface SmsRemindersApi {
  getSmsReminders(): Promise<Safe<TSmsReminders>>;
  updateSmsChannel(
    data: TUpdateSmsReminderChannel
  ): Promise<Safe<TSmsReminderChannel>>;
  updateSmsRule(
    slug: string,
    data: TUpdateSmsReminderRule
  ): Promise<Safe<TSmsReminderRule>>;
  saveSmsTemplate(
    slug: string,
    data: TSaveSmsReminderTemplate
  ): Promise<Safe<TSmsReminderTemplate>>;
  sendSmsTest(slug: string): Promise<Safe<TSmsReminderTest>>;
}

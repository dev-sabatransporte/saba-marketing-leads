import type {
  TSaveSmsReminderTemplate,
  TSmsReminders,
  TSmsReminderTemplate,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: the only thing the SMS reminders need from the API. */
export interface SmsRemindersApi {
  getSmsReminders(): Promise<Safe<TSmsReminders>>;
  saveSmsTemplate(
    slug: string,
    data: TSaveSmsReminderTemplate
  ): Promise<Safe<TSmsReminderTemplate>>;
}

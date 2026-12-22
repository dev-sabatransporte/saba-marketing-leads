import type {
  TPushReminders,
  TPushReminderTemplate,
  TSavePushReminderTemplate,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: the only thing the push reminders need from the API. */
export interface PushRemindersApi {
  getPushReminders(): Promise<Safe<TPushReminders>>;
  savePushTemplate(
    slug: string,
    data: TSavePushReminderTemplate
  ): Promise<Safe<TPushReminderTemplate>>;
}

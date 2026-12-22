import type {
  TEmailReminderPreview,
  TEmailReminders,
  TEmailReminderTemplate,
  TPreviewEmailReminder,
  TSaveEmailReminderTemplate,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: the only thing the email reminders need from the API. */
export interface EmailRemindersApi {
  getEmailReminders(): Promise<Safe<TEmailReminders>>;
  saveEmailTemplate(
    slug: string,
    data: TSaveEmailReminderTemplate
  ): Promise<Safe<TEmailReminderTemplate>>;
  previewEmail(
    slug: string,
    data: TPreviewEmailReminder
  ): Promise<Safe<TEmailReminderPreview>>;
}

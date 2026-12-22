import type {
  EmailReminderPreview,
  EmailReminders,
  EmailReminderTemplate,
} from '../../domain/EmailReminders';
import type { ReminderChannelPort } from './ReminderChannelPort';

export interface EmailRemindersPort extends ReminderChannelPort {
  read(credential: string): Promise<EmailReminders>;
  saveTemplate(
    template: EmailReminderTemplate,
    credential: string
  ): Promise<EmailReminderTemplate>;
  /** Renders a draft with Saba's design and sample data; saves nothing. */
  preview(
    draft: EmailReminderTemplate,
    credential: string
  ): Promise<EmailReminderPreview>;
}

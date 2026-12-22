import type {
  PushReminders,
  PushReminderTemplate,
} from '../../domain/PushReminders';
import type { ReminderChannelPort } from './ReminderChannelPort';

export interface PushRemindersPort extends ReminderChannelPort {
  read(credential: string): Promise<PushReminders>;
  saveTemplate(
    template: PushReminderTemplate,
    credential: string
  ): Promise<PushReminderTemplate>;
}

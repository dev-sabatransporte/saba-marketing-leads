import type { SmsReminderTotals } from '../../domain/ReminderSends';
import type {
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';
import type { ReminderChannelPort } from './ReminderChannelPort';

export interface SmsRemindersPort extends ReminderChannelPort {
  read(credential: string): Promise<SmsReminders>;
  saveTemplate(
    template: SmsReminderTemplate,
    credential: string
  ): Promise<SmsReminderTemplate>;
  readTotals(credential: string): Promise<SmsReminderTotals>;
}

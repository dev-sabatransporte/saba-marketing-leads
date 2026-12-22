import type { ReminderRule, Reminders } from './reminders.model';

export interface SmsReminderTemplate {
  slug: string;
  message: string;
}

export type SmsReminderStage = ReminderRule & SmsReminderTemplate;

export type SmsReminders = Reminders<SmsReminderStage>;

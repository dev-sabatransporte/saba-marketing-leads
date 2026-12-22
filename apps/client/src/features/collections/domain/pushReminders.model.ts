import type { ReminderRule, Reminders } from './reminders.model';

export interface PushReminderTexts {
  title: string;
  message: string;
}

export type PushReminderTemplate = { slug: string } & PushReminderTexts;

export type PushReminderStage = ReminderRule & PushReminderTemplate;

export type PushReminders = Reminders<PushReminderStage>;

import type { ReminderRule, Reminders } from './reminders.model';

/** The texts of the email: the rest of it is Saba's design. */
export interface EmailReminderTexts {
  subject: string;
  intro: string;
}

export type EmailReminderTemplate = { slug: string } & EmailReminderTexts;

export type EmailReminderStage = ReminderRule & EmailReminderTemplate;

export type EmailReminders = Reminders<EmailReminderStage>;

export interface EmailReminderPreview {
  subject: string;
  html: string;
}

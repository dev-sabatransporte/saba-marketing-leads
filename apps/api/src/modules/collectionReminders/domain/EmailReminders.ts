import type { ReminderRule } from './ReminderRule';

export interface EmailReminderTemplate {
  slug: string;
  subject: string;
  /** Empty, Saba sends its default text. */
  intro: string;
}

export type EmailReminderStage = ReminderRule & EmailReminderTemplate;

export interface EmailReminders {
  /** The channel switch: off, no stage goes out. */
  enabled: boolean;
  /** In the order Saba sends them. */
  stages: EmailReminderStage[];
}

/** A template as the customer gets it, filled with Saba's sample data. */
export interface EmailReminderPreview {
  subject: string;
  html: string;
}

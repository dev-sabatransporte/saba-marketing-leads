import type { ReminderRule } from './ReminderRule';

export interface SmsReminderTemplate {
  slug: string;
  /** With Saba's variables unfilled, e.g. `{nombre}`. */
  message: string;
}

export type SmsReminderStage = ReminderRule & SmsReminderTemplate;

export interface SmsReminders {
  /** The channel switch: off, no stage goes out. */
  enabled: boolean;
  /** In the order Saba sends them. */
  stages: SmsReminderStage[];
}

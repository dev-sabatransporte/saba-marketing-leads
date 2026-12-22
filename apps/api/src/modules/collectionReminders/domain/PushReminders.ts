import type { ReminderRule } from './ReminderRule';

export interface PushReminderTemplate {
  slug: string;
  /** Both with Saba's variables unfilled, e.g. `{nombre}`. */
  title: string;
  message: string;
}

export type PushReminderStage = ReminderRule & PushReminderTemplate;

export interface PushReminders {
  /** The channel switch: off, no stage goes out. */
  enabled: boolean;
  /** In the order Saba sends them. */
  stages: PushReminderStage[];
}

/** When a stage goes out. Saba names the stages; this repo only shows them. */
export interface SmsReminderRule {
  slug: string;
  label: string;
  enabled: boolean;
  /** `HH:MM`, 24 h, Caracas time. */
  sendTime: string;
}

export interface SmsReminderTemplate {
  slug: string;
  /** With Saba's variables unfilled, e.g. `{nombre}`. */
  message: string;
}

export type SmsReminderStage = SmsReminderRule & SmsReminderTemplate;

export interface SmsReminders {
  /** The channel switch: off, no stage goes out. */
  enabled: boolean;
  /** In the order Saba sends them. */
  stages: SmsReminderStage[];
}

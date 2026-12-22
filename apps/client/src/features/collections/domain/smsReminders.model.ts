export interface SmsReminderRule {
  slug: string;
  label: string;
  enabled: boolean;
  /** `HH:MM`, 24 h, Caracas time. */
  sendTime: string;
}

export interface SmsReminderTemplate {
  slug: string;
  message: string;
}

export type SmsReminderStage = SmsReminderRule & SmsReminderTemplate;

export interface SmsReminders {
  /** The channel switch: off, no stage goes out. */
  enabled: boolean;
  stages: SmsReminderStage[];
}

/** The reminders with what was just saved of one stage. */
export function withStage(
  reminders: SmsReminders,
  saved: Partial<SmsReminderStage> & { slug: string }
): SmsReminders {
  return {
    ...reminders,
    stages: reminders.stages.map((stage) =>
      stage.slug === saved.slug ? { ...stage, ...saved } : stage
    ),
  };
}

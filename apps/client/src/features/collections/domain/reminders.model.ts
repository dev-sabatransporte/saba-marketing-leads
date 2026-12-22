/** The channels with a screen here. The names are part of the API's paths. */
export type ReminderChannel = 'sms' | 'email' | 'push';

/** The channels whose screen shows how many went out since the first one. */
export type ReminderTotalsChannel = Exclude<ReminderChannel, 'email'>;

export interface ReminderRule {
  slug: string;
  label: string;
  enabled: boolean;
  /** `HH:MM`, 24 h, Caracas time. */
  sendTime: string;
}

/** One channel's reminders. Each channel adds its texts to the stages. */
export interface Reminders<TStage extends ReminderRule = ReminderRule> {
  /** The channel switch: off, no stage goes out. */
  enabled: boolean;
  stages: TStage[];
}

/** The reminders with what was just saved of one stage. */
export function withStage<TStage extends ReminderRule>(
  reminders: Reminders<TStage>,
  saved: Partial<TStage> & { slug: string }
): Reminders<TStage> {
  return {
    ...reminders,
    stages: reminders.stages.map((stage) =>
      stage.slug === saved.slug ? { ...stage, ...saved } : stage
    ),
  };
}

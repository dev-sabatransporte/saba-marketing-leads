/** When a stage goes out. Saba names the stages; this repo only shows them. */
export interface ReminderRule {
  slug: string;
  label: string;
  enabled: boolean;
  /** `HH:MM`, 24 h, Caracas time. */
  sendTime: string;
}

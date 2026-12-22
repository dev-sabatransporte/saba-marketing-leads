/** Payment reminders of one channel. */
export interface ReminderCounts {
  sent: number;
  failed: number;
}

/** What went out today, in Caracas time. */
export interface RemindersToday {
  sms: ReminderCounts;
  email: ReminderCounts;
  push: ReminderCounts;
}

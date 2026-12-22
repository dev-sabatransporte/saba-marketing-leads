import type { RemindersToday } from '../../domain/ReminderSends';

/** What went out today, in the three channels. Read only. */
export interface RemindersTodayPort {
  readToday(credential: string): Promise<RemindersToday>;
}

import type { TRemindersToday } from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: today's payment reminders from the API. */
export interface RemindersTodayApi {
  getRemindersToday(): Promise<Safe<TRemindersToday>>;
}

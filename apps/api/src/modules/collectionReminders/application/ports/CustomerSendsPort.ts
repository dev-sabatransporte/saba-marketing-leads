import type { ReminderSends } from '../../domain/ReminderSends';

/** The reminders of one customer, in the three channels. Read only. */
export interface CustomerSendsPort {
  listSends(
    applicationId: string,
    page: number,
    credential: string
  ): Promise<ReminderSends>;
}

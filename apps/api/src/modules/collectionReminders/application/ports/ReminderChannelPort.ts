import type { ReminderRule } from '../../domain/ReminderRule';
import type {
  ReminderSends,
  ReminderSendsFilters,
  ReminderTotals,
  UpcomingReminders,
} from '../../domain/ReminderSends';

export interface ReminderRulePatch {
  enabled?: boolean;
  sendTime?: string;
}

/**
 * What the payment reminders of every channel share. They are owned by Saba:
 * its cron reads what is saved here. `credential` is the agent's session token:
 * Saba validates who is asking and records who made each change. The
 * controllers use these ports directly: the rules live in Saba, so a use case
 * here would only delegate.
 */
export interface ReminderChannelPort {
  /** Returns the switch as Saba saved it. */
  setEnabled(enabled: boolean, credential: string): Promise<boolean>;
  updateRule(
    slug: string,
    patch: ReminderRulePatch,
    credential: string
  ): Promise<ReminderRule>;
  /**
   * Sends the saved template to Saba's test recipient, or to the agent's own
   * devices in push, and returns where it went.
   */
  sendTest(slug: string, credential: string): Promise<string>;
  /** Since the first reminder. */
  readTotals(credential: string): Promise<ReminderTotals>;
  listSends(
    page: number,
    filters: ReminderSendsFilters,
    credential: string
  ): Promise<ReminderSends>;
  /** Who gets today's send of a stage: nobody if it or the channel is off. */
  listUpcoming(
    slug: string,
    page: number,
    credential: string
  ): Promise<UpcomingReminders>;
}

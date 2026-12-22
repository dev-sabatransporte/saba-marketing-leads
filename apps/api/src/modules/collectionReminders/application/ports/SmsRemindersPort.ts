import type {
  SmsReminderSends,
  SmsReminderTotals,
  UpcomingSmsReminders,
} from '../../domain/SmsReminderSends';
import type {
  SmsReminderRule,
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';

export interface SmsReminderRulePatch {
  enabled?: boolean;
  sendTime?: string;
}

/**
 * SMS payment reminders, owned by Saba: its cron reads what is saved here.
 * `credential` is the agent's session token: Saba validates who is asking and
 * records who made each change. The controller uses this port directly: the
 * rules live in Saba, so a use case here would only delegate.
 */
export interface SmsRemindersPort {
  read(credential: string): Promise<SmsReminders>;
  /** Returns the switch as Saba saved it. */
  setEnabled(enabled: boolean, credential: string): Promise<boolean>;
  updateRule(
    slug: string,
    patch: SmsReminderRulePatch,
    credential: string
  ): Promise<SmsReminderRule>;
  saveTemplate(
    template: SmsReminderTemplate,
    credential: string
  ): Promise<SmsReminderTemplate>;
  /** Sends the saved template to Saba's test number and returns that number. */
  sendTest(slug: string, credential: string): Promise<string>;
  readTotals(credential: string): Promise<SmsReminderTotals>;
  listSends(page: number, credential: string): Promise<SmsReminderSends>;
  /** Who gets today's send of a stage: nobody if it or the channel is off. */
  listUpcoming(
    slug: string,
    page: number,
    credential: string
  ): Promise<UpcomingSmsReminders>;
}

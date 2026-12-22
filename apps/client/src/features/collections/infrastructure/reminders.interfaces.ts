import type {
  TReminderChannel,
  TReminderChannelName,
  TReminderRule,
  TReminderSends,
  TReminderSendsFilters,
  TReminderTest,
  TReminderTotals,
  TReminderTotalsChannel,
  TUpcomingReminders,
  TUpdateReminderChannel,
  TUpdateReminderRule,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: what every channel needs from the API. */
export interface RemindersApi {
  updateReminderChannel(
    channel: TReminderChannelName,
    data: TUpdateReminderChannel
  ): Promise<Safe<TReminderChannel>>;
  updateReminderRule(
    channel: TReminderChannelName,
    slug: string,
    data: TUpdateReminderRule
  ): Promise<Safe<TReminderRule>>;
  sendReminderTest(
    channel: TReminderChannelName,
    slug: string
  ): Promise<Safe<TReminderTest>>;
  getReminderTotals(
    channel: TReminderTotalsChannel
  ): Promise<Safe<TReminderTotals>>;
  getReminderSends(
    channel: TReminderChannelName,
    page: number,
    filters: TReminderSendsFilters
  ): Promise<Safe<TReminderSends>>;
  getCustomerReminderSends(
    applicationId: string,
    page: number
  ): Promise<Safe<TReminderSends>>;
  getUpcomingReminders(
    channel: TReminderChannelName,
    slug: string,
    page: number
  ): Promise<Safe<TUpcomingReminders>>;
}

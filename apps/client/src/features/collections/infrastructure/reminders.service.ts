import type { TUpdateReminderRule } from '@repo/schemas';
import type {
  ReminderSends,
  ReminderSendsFilters,
  ReminderTotals,
  UpcomingReminders,
} from '../domain/reminderSends.model';
import type {
  ReminderChannel,
  ReminderRule,
  ReminderTotalsChannel,
} from '../domain/reminders.model';
import type { RemindersApi } from './reminders.interfaces';
import {
  toRuleDomain,
  toSendsDomain,
  toTotalsDomain,
  toUpcomingDomain,
} from './reminders.transform';
import { unwrap } from './unwrap';

/** What works the same in every channel: its switch, its stages, its test and its sends. */
export class RemindersServiceClass {
  constructor(private remindersApi: RemindersApi) {}

  /** Returns the switch as it was saved. */
  async setEnabled(
    channel: ReminderChannel,
    enabled: boolean
  ): Promise<boolean> {
    return unwrap(
      await this.remindersApi.updateReminderChannel(channel, { enabled })
    ).enabled;
  }

  async updateRule(
    channel: ReminderChannel,
    slug: string,
    patch: TUpdateReminderRule
  ): Promise<ReminderRule> {
    return toRuleDomain(
      unwrap(await this.remindersApi.updateReminderRule(channel, slug, patch))
    );
  }

  /** Returns where the test went. */
  async sendTest(channel: ReminderChannel, slug: string): Promise<string> {
    return unwrap(await this.remindersApi.sendReminderTest(channel, slug)).to;
  }

  async getTotals(channel: ReminderTotalsChannel): Promise<ReminderTotals> {
    return toTotalsDomain(
      unwrap(await this.remindersApi.getReminderTotals(channel))
    );
  }

  async getSends(
    channel: ReminderChannel,
    page: number,
    filters: ReminderSendsFilters
  ): Promise<ReminderSends> {
    return toSendsDomain(
      unwrap(await this.remindersApi.getReminderSends(channel, page, filters))
    );
  }

  /** One customer's sends, in the three channels. */
  async getCustomerSends(
    applicationId: string,
    page: number
  ): Promise<ReminderSends> {
    return toSendsDomain(
      unwrap(
        await this.remindersApi.getCustomerReminderSends(applicationId, page)
      )
    );
  }

  async getUpcoming(
    channel: ReminderChannel,
    slug: string,
    page: number
  ): Promise<UpcomingReminders> {
    return toUpcomingDomain(
      unwrap(await this.remindersApi.getUpcomingReminders(channel, slug, page))
    );
  }
}

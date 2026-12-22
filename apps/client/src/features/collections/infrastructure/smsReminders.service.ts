import type { TUpdateSmsReminderRule } from '@repo/schemas';
import type { Safe } from '@repo/utils';
import type {
  SmsReminderRule,
  SmsReminders,
  SmsReminderTemplate,
} from '../domain/smsReminders.model';
import type { SmsRemindersApi } from './smsReminders.interfaces';
import {
  toRuleDomain,
  toSmsRemindersDomain,
  toTemplateDomain,
} from './smsReminders.transform';

function data<T>(result: Safe<T>): T {
  if (!result.success) throw new Error(result.error);
  return result.data;
}

export class SmsRemindersServiceClass {
  constructor(private remindersApi: SmsRemindersApi) {}

  async get(): Promise<SmsReminders> {
    return toSmsRemindersDomain(
      data(await this.remindersApi.getSmsReminders())
    );
  }

  /** Returns the switch as it was saved. */
  async setEnabled(enabled: boolean): Promise<boolean> {
    return data(await this.remindersApi.updateSmsChannel({ enabled })).enabled;
  }

  async updateRule(
    slug: string,
    patch: TUpdateSmsReminderRule
  ): Promise<SmsReminderRule> {
    return toRuleDomain(
      data(await this.remindersApi.updateSmsRule(slug, patch))
    );
  }

  async saveTemplate(
    slug: string,
    message: string
  ): Promise<SmsReminderTemplate> {
    return toTemplateDomain(
      data(await this.remindersApi.saveSmsTemplate(slug, { message }))
    );
  }

  /** Returns the number the test went to. */
  async sendTest(slug: string): Promise<string> {
    return data(await this.remindersApi.sendSmsTest(slug)).to;
  }
}

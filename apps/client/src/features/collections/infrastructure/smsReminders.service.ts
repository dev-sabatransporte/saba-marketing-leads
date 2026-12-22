import type {
  SmsReminders,
  SmsReminderTemplate,
} from '../domain/smsReminders.model';
import type { SmsRemindersApi } from './smsReminders.interfaces';
import {
  toSmsRemindersDomain,
  toTemplateDomain,
} from './smsReminders.transform';
import { unwrap } from './unwrap';

export class SmsRemindersServiceClass {
  constructor(private remindersApi: SmsRemindersApi) {}

  async get(): Promise<SmsReminders> {
    return toSmsRemindersDomain(
      unwrap(await this.remindersApi.getSmsReminders())
    );
  }

  async saveTemplate(
    slug: string,
    message: string
  ): Promise<SmsReminderTemplate> {
    return toTemplateDomain(
      unwrap(await this.remindersApi.saveSmsTemplate(slug, { message }))
    );
  }
}

import type {
  PushReminders,
  PushReminderTemplate,
  PushReminderTexts,
} from '../domain/pushReminders.model';
import type { PushRemindersApi } from './pushReminders.interfaces';
import {
  toPushRemindersDomain,
  toTemplateDomain,
} from './pushReminders.transform';
import { unwrap } from './unwrap';

export class PushRemindersServiceClass {
  constructor(private remindersApi: PushRemindersApi) {}

  async get(): Promise<PushReminders> {
    return toPushRemindersDomain(
      unwrap(await this.remindersApi.getPushReminders())
    );
  }

  async saveTemplate(
    slug: string,
    texts: PushReminderTexts
  ): Promise<PushReminderTemplate> {
    return toTemplateDomain(
      unwrap(await this.remindersApi.savePushTemplate(slug, texts))
    );
  }
}

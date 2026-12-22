import type {
  EmailReminderPreview,
  EmailReminders,
  EmailReminderTemplate,
  EmailReminderTexts,
} from '../domain/emailReminders.model';
import type { EmailRemindersApi } from './emailReminders.interfaces';
import {
  toEmailRemindersDomain,
  toPreviewDomain,
  toTemplateDomain,
} from './emailReminders.transform';
import { unwrap } from './unwrap';

export class EmailRemindersServiceClass {
  constructor(private remindersApi: EmailRemindersApi) {}

  async get(): Promise<EmailReminders> {
    return toEmailRemindersDomain(
      unwrap(await this.remindersApi.getEmailReminders())
    );
  }

  async saveTemplate(
    slug: string,
    texts: EmailReminderTexts
  ): Promise<EmailReminderTemplate> {
    return toTemplateDomain(
      unwrap(await this.remindersApi.saveEmailTemplate(slug, texts))
    );
  }

  /** The email a customer would get with these texts; saves nothing. */
  async preview(
    slug: string,
    texts: EmailReminderTexts
  ): Promise<EmailReminderPreview> {
    return toPreviewDomain(
      unwrap(await this.remindersApi.previewEmail(slug, texts))
    );
  }
}

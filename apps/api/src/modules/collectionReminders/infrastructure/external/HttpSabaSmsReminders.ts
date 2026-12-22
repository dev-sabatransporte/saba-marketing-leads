import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { SmsRemindersPort } from '../../application/ports/SmsRemindersPort';
import type {
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';
import { HttpSabaReminderChannel } from './HttpSabaReminderChannel';

// Saba server contract: mapped here to this repo's domain.
const templateSchema = z.object({ slug: z.string(), body: z.string() });
const templatesResponse = z.object({ templates: z.array(templateSchema) });
const templateResponse = z.object({ template: templateSchema });

@Injectable()
export class HttpSabaSmsReminders
  extends HttpSabaReminderChannel
  implements SmsRemindersPort
{
  protected readonly channel = 'sms';

  read(credential: string): Promise<SmsReminders> {
    return this.readWith(credential, templatesResponse, (template) => ({
      message: template?.body ?? '',
    }));
  }

  async saveTemplate(
    { slug, message }: SmsReminderTemplate,
    credential: string
  ): Promise<SmsReminderTemplate> {
    const { template } = await this.ask(
      credential,
      'PUT',
      `${this.path}/templates/${slug}`,
      templateResponse,
      { body: message }
    );
    return { slug: template.slug, message: template.body };
  }
}

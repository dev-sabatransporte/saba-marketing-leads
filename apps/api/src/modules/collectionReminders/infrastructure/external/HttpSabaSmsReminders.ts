import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { SmsRemindersPort } from '../../application/ports/SmsRemindersPort';
import type { SmsReminderTotals } from '../../domain/ReminderSends';
import type {
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';
import { HttpSabaReminderChannel } from './HttpSabaReminderChannel';

// Saba server contract: mapped here to this repo's domain.
const templateSchema = z.object({ slug: z.string(), body: z.string() });
const templatesResponse = z.object({ templates: z.array(templateSchema) });
const templateResponse = z.object({ template: templateSchema });
const summaryResponse = z.object({
  total: z.object({
    sms: z.object({ sent: z.number(), failed: z.number() }),
  }),
});
@Injectable()
export class HttpSabaSmsReminders
  extends HttpSabaReminderChannel
  implements SmsRemindersPort
{
  protected readonly path = '/sms';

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

  async readTotals(credential: string): Promise<SmsReminderTotals> {
    const { total } = await this.ask(
      credential,
      'GET',
      '/summary',
      summaryResponse
    );
    return total.sms;
  }
}

import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { PushRemindersPort } from '../../application/ports/PushRemindersPort';
import type {
  PushReminders,
  PushReminderTemplate,
} from '../../domain/PushReminders';
import { HttpSabaReminderChannel } from './HttpSabaReminderChannel';

// Saba server contract: mapped here to this repo's domain.
const templateSchema = z.object({
  slug: z.string(),
  title: z.string(),
  body: z.string(),
});
const templatesResponse = z.object({ templates: z.array(templateSchema) });
const templateResponse = z.object({ template: templateSchema });

@Injectable()
export class HttpSabaPushReminders
  extends HttpSabaReminderChannel
  implements PushRemindersPort
{
  protected readonly channel = 'push';

  read(credential: string): Promise<PushReminders> {
    return this.readWith(credential, templatesResponse, (template) => ({
      title: template?.title ?? '',
      message: template?.body ?? '',
    }));
  }

  async saveTemplate(
    { slug, title, message }: PushReminderTemplate,
    credential: string
  ): Promise<PushReminderTemplate> {
    const { template } = await this.ask(
      credential,
      'PUT',
      `${this.path}/templates/${slug}`,
      templateResponse,
      { title, body: message }
    );
    return {
      slug: template.slug,
      title: template.title,
      message: template.body,
    };
  }
}

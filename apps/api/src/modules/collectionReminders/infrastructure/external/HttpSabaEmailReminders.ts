import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { EmailRemindersPort } from '../../application/ports/EmailRemindersPort';
import type {
  EmailReminderPreview,
  EmailReminders,
  EmailReminderTemplate,
} from '../../domain/EmailReminders';
import { HttpSabaReminderChannel } from './HttpSabaReminderChannel';

// Saba server contract: mapped here to this repo's domain.
const templateSchema = z.object({
  slug: z.string(),
  subject: z.string(),
  intro_text: z.string(),
});
const templatesResponse = z.object({ templates: z.array(templateSchema) });
const templateResponse = z.object({ template: templateSchema });
const previewResponse = z.object({ subject: z.string(), html: z.string() });

@Injectable()
export class HttpSabaEmailReminders
  extends HttpSabaReminderChannel
  implements EmailRemindersPort
{
  protected readonly channel = 'email';

  read(credential: string): Promise<EmailReminders> {
    return this.readWith(credential, templatesResponse, (template) => ({
      subject: template?.subject ?? '',
      intro: template?.intro_text ?? '',
    }));
  }

  async saveTemplate(
    { slug, subject, intro }: EmailReminderTemplate,
    credential: string
  ): Promise<EmailReminderTemplate> {
    const { template } = await this.ask(
      credential,
      'PUT',
      `${this.path}/templates/${slug}`,
      templateResponse,
      { subject, intro_text: intro }
    );
    return {
      slug: template.slug,
      subject: template.subject,
      intro: template.intro_text,
    };
  }

  preview(
    { slug, subject, intro }: EmailReminderTemplate,
    credential: string
  ): Promise<EmailReminderPreview> {
    return this.ask(
      credential,
      'POST',
      `${this.path}/templates/${slug}/preview`,
      previewResponse,
      { subject, intro_text: intro }
    );
  }
}

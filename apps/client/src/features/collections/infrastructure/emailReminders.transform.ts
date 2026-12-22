import type {
  TEmailReminderPreview,
  TEmailReminders,
  TEmailReminderTemplate,
} from '@repo/schemas';
import type {
  EmailReminderPreview,
  EmailReminders,
  EmailReminderTemplate,
} from '../domain/emailReminders.model';
import { toRuleDomain } from './reminders.transform';

export function toTemplateDomain(
  dto: TEmailReminderTemplate
): EmailReminderTemplate {
  return { slug: dto.slug, subject: dto.subject, intro: dto.intro };
}

export function toEmailRemindersDomain(dto: TEmailReminders): EmailReminders {
  return {
    enabled: dto.enabled,
    stages: dto.stages.map((stage) => ({
      ...toRuleDomain(stage),
      ...toTemplateDomain(stage),
    })),
  };
}

export function toPreviewDomain(
  dto: TEmailReminderPreview
): EmailReminderPreview {
  return { subject: dto.subject, html: dto.html };
}

import type { TPushReminders, TPushReminderTemplate } from '@repo/schemas';
import type {
  PushReminders,
  PushReminderTemplate,
} from '../domain/pushReminders.model';
import { toRuleDomain } from './reminders.transform';

export function toTemplateDomain(
  dto: TPushReminderTemplate
): PushReminderTemplate {
  return { slug: dto.slug, title: dto.title, message: dto.message };
}

export function toPushRemindersDomain(dto: TPushReminders): PushReminders {
  return {
    enabled: dto.enabled,
    stages: dto.stages.map((stage) => ({
      ...toRuleDomain(stage),
      ...toTemplateDomain(stage),
    })),
  };
}

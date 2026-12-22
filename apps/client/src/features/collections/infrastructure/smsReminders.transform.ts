import type { TSmsReminders, TSmsReminderTemplate } from '@repo/schemas';
import type {
  SmsReminders,
  SmsReminderTemplate,
} from '../domain/smsReminders.model';
import { toRuleDomain } from './reminders.transform';

export function toTemplateDomain(
  dto: TSmsReminderTemplate
): SmsReminderTemplate {
  return { slug: dto.slug, message: dto.message };
}

export function toSmsRemindersDomain(dto: TSmsReminders): SmsReminders {
  return {
    enabled: dto.enabled,
    stages: dto.stages.map((stage) => ({
      ...toRuleDomain(stage),
      ...toTemplateDomain(stage),
    })),
  };
}

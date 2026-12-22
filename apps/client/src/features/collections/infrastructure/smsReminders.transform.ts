import type {
  TSmsReminderRule,
  TSmsReminders,
  TSmsReminderTemplate,
} from '@repo/schemas';
import type {
  SmsReminderRule,
  SmsReminders,
  SmsReminderTemplate,
} from '../domain/smsReminders.model';

export function toRuleDomain(dto: TSmsReminderRule): SmsReminderRule {
  return {
    slug: dto.slug,
    label: dto.label,
    enabled: dto.enabled,
    sendTime: dto.sendTime,
  };
}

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

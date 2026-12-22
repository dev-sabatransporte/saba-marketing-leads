import type {
  TSmsReminders,
  TSmsReminderTemplate,
  TSmsReminderTotals,
} from '@repo/schemas';
import type { SmsReminderTotals } from '../domain/reminderSends.model';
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

export function toTotalsDomain(dto: TSmsReminderTotals): SmsReminderTotals {
  return { sent: dto.sent, failed: dto.failed };
}

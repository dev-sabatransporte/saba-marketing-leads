import type {
  TSmsRemindersResponse,
  TSmsReminderTemplateResponse,
  TSmsReminderTotalsResponse,
} from '@repo/schemas';
import type { SmsReminderTotals } from '../../domain/ReminderSends';
import type {
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';

export function toSmsRemindersResponse(
  reminders: SmsReminders
): TSmsRemindersResponse {
  return { success: true, data: reminders };
}

export function toTemplateResponse(
  template: SmsReminderTemplate
): TSmsReminderTemplateResponse {
  return { success: true, data: template };
}

export function toTotalsResponse(
  totals: SmsReminderTotals
): TSmsReminderTotalsResponse {
  return { success: true, data: totals };
}

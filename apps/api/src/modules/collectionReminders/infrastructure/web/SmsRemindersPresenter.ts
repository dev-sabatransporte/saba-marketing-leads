import type {
  TSmsRemindersResponse,
  TSmsReminderTemplateResponse,
} from '@repo/schemas';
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

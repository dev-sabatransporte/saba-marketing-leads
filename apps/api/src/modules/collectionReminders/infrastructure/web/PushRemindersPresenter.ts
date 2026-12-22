import type {
  TPushRemindersResponse,
  TPushReminderTemplateResponse,
} from '@repo/schemas';
import type {
  PushReminders,
  PushReminderTemplate,
} from '../../domain/PushReminders';

export function toPushRemindersResponse(
  reminders: PushReminders
): TPushRemindersResponse {
  return { success: true, data: reminders };
}

export function toTemplateResponse(
  template: PushReminderTemplate
): TPushReminderTemplateResponse {
  return { success: true, data: template };
}

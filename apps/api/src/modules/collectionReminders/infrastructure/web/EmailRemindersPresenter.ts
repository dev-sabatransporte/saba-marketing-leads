import type {
  TEmailReminderPreviewResponse,
  TEmailRemindersResponse,
  TEmailReminderTemplateResponse,
} from '@repo/schemas';
import type {
  EmailReminderPreview,
  EmailReminders,
  EmailReminderTemplate,
} from '../../domain/EmailReminders';

export function toEmailRemindersResponse(
  reminders: EmailReminders
): TEmailRemindersResponse {
  return { success: true, data: reminders };
}

export function toTemplateResponse(
  template: EmailReminderTemplate
): TEmailReminderTemplateResponse {
  return { success: true, data: template };
}

export function toPreviewResponse(
  preview: EmailReminderPreview
): TEmailReminderPreviewResponse {
  return { success: true, data: preview };
}

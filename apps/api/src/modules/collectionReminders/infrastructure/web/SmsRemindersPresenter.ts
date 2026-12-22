import type {
  TSmsReminderChannelResponse,
  TSmsReminderRuleResponse,
  TSmsRemindersResponse,
  TSmsReminderTemplateResponse,
  TSmsReminderTestResponse,
} from '@repo/schemas';
import type {
  SmsReminderRule,
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';

export function toSmsRemindersResponse(
  reminders: SmsReminders
): TSmsRemindersResponse {
  return { success: true, data: reminders };
}

export function toChannelResponse(
  enabled: boolean
): TSmsReminderChannelResponse {
  return { success: true, data: { enabled } };
}

export function toRuleResponse(
  rule: SmsReminderRule
): TSmsReminderRuleResponse {
  return { success: true, data: rule };
}

export function toTemplateResponse(
  template: SmsReminderTemplate
): TSmsReminderTemplateResponse {
  return { success: true, data: template };
}

export function toTestResponse(to: string): TSmsReminderTestResponse {
  return { success: true, data: { to } };
}

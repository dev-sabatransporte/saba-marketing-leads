import type {
  TSmsReminderChannelResponse,
  TSmsReminderRuleResponse,
  TSmsReminderSendsResponse,
  TSmsRemindersResponse,
  TSmsReminderTemplateResponse,
  TSmsReminderTestResponse,
  TSmsReminderTotalsResponse,
  TUpcomingSmsRemindersResponse,
} from '@repo/schemas';
import type {
  SmsReminderSends,
  SmsReminderTotals,
  UpcomingSmsReminders,
} from '../../domain/SmsReminderSends';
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

export function toTotalsResponse(
  totals: SmsReminderTotals
): TSmsReminderTotalsResponse {
  return { success: true, data: totals };
}

export function toSendsResponse(
  sends: SmsReminderSends
): TSmsReminderSendsResponse {
  return { success: true, data: sends };
}

export function toUpcomingResponse(
  upcoming: UpcomingSmsReminders
): TUpcomingSmsRemindersResponse {
  return { success: true, data: upcoming };
}

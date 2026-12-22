import type {
  TReminderChannelResponse,
  TReminderRuleResponse,
  TReminderSendsResponse,
  TReminderTestResponse,
  TUpcomingRemindersResponse,
} from '@repo/schemas';
import type { ReminderRule } from '../../domain/ReminderRule';
import type {
  ReminderSends,
  UpcomingReminders,
} from '../../domain/ReminderSends';

export function toChannelResponse(enabled: boolean): TReminderChannelResponse {
  return { success: true, data: { enabled } };
}

export function toRuleResponse(rule: ReminderRule): TReminderRuleResponse {
  return { success: true, data: rule };
}

export function toTestResponse(to: string): TReminderTestResponse {
  return { success: true, data: { to } };
}

export function toSendsResponse(sends: ReminderSends): TReminderSendsResponse {
  return { success: true, data: sends };
}

export function toUpcomingResponse(
  upcoming: UpcomingReminders
): TUpcomingRemindersResponse {
  return { success: true, data: upcoming };
}

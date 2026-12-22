import type {
  TReminderChannelResponse,
  TReminderRuleResponse,
  TReminderSendsResponse,
  TRemindersTodayResponse,
  TReminderTestResponse,
  TReminderTotalsResponse,
  TUpcomingRemindersResponse,
} from '@repo/schemas';
import type { ReminderRule } from '../../domain/ReminderRule';
import type {
  ReminderSends,
  RemindersToday,
  ReminderTotals,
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

export function toTotalsResponse(
  totals: ReminderTotals
): TReminderTotalsResponse {
  return { success: true, data: totals };
}

export function toTodayResponse(
  today: RemindersToday
): TRemindersTodayResponse {
  return { success: true, data: today };
}

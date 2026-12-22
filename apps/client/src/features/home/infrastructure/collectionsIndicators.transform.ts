import type { TRemindersToday, TReminderTotals } from '@repo/schemas';
import type {
  ReminderCounts,
  RemindersToday,
} from '../domain/collectionsIndicators.model';

function toCounts(dto: TReminderTotals): ReminderCounts {
  return { sent: dto.sent, failed: dto.failed };
}

export function toRemindersTodayDomain(dto: TRemindersToday): RemindersToday {
  return {
    sms: toCounts(dto.sms),
    email: toCounts(dto.email),
    push: toCounts(dto.push),
  };
}

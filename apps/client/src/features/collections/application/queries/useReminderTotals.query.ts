'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { ReminderTotals } from '../../domain/reminderSends.model';
import type { ReminderTotalsChannel } from '../../domain/reminders.model';
import { RemindersService } from '../../infrastructure';

export function useReminderTotals(
  channel: ReminderTotalsChannel
): UseQueryResult<ReminderTotals> {
  return useQuery({
    queryKey: ['collections', 'totals', channel],
    queryFn: () => RemindersService.getTotals(channel),
  });
}

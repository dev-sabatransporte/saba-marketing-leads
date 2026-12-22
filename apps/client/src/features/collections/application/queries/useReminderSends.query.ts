'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type {
  ReminderSends,
  ReminderSendsFilters,
} from '../../domain/reminderSends.model';
import type { ReminderChannel } from '../../domain/reminders.model';
import { RemindersService } from '../../infrastructure';

export function useReminderSends(
  channel: ReminderChannel,
  page: number,
  filters: ReminderSendsFilters
): UseQueryResult<ReminderSends> {
  return useQuery({
    queryKey: ['collections', 'sends', channel, page, filters],
    queryFn: () => RemindersService.getSends(channel, page, filters),
    placeholderData: keepPreviousData,
  });
}

'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type { ReminderSends } from '../../domain/reminderSends.model';
import type { ReminderChannel } from '../../domain/reminders.model';
import { RemindersService } from '../../infrastructure';

export function useReminderSends(
  channel: ReminderChannel,
  page: number
): UseQueryResult<ReminderSends> {
  return useQuery({
    queryKey: ['collections', 'sends', channel, page],
    queryFn: () => RemindersService.getSends(channel, page),
    placeholderData: keepPreviousData,
  });
}

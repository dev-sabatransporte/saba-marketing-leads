'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type { UpcomingReminders } from '../../domain/reminderSends.model';
import type { ReminderChannel } from '../../domain/reminders.model';
import { RemindersService } from '../../infrastructure';
import { upcomingQueryKey } from './remindersQueryKeys';

/** Mount it once per stage: the previous page shown while loading is of its own. */
export function useUpcomingReminders(
  channel: ReminderChannel,
  slug: string,
  page: number
): UseQueryResult<UpcomingReminders> {
  return useQuery({
    queryKey: [...upcomingQueryKey(channel), slug, page],
    queryFn: () => RemindersService.getUpcoming(channel, slug, page),
    placeholderData: keepPreviousData,
  });
}

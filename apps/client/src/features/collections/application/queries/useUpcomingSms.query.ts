'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type { UpcomingSmsReminders } from '../../domain/smsReminderSends.model';
import { SmsRemindersService } from '../../infrastructure';

export const UPCOMING_SMS_QUERY_KEY = ['collections', 'upcomingSms'] as const;

/** Mount it once per stage: the previous page shown while loading is of its own. */
export function useUpcomingSms(
  slug: string,
  page: number
): UseQueryResult<UpcomingSmsReminders> {
  return useQuery({
    queryKey: [...UPCOMING_SMS_QUERY_KEY, slug, page],
    queryFn: () => SmsRemindersService.getUpcoming(slug, page),
    placeholderData: keepPreviousData,
  });
}

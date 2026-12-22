'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type { ReminderSends } from '../../domain/reminderSends.model';
import { RemindersService } from '../../infrastructure';

/** Mount it once per customer: the previous page shown while loading is theirs. */
export function useCustomerSends(
  applicationId: string,
  page: number
): UseQueryResult<ReminderSends> {
  return useQuery({
    queryKey: ['collections', 'customerSends', applicationId, page],
    queryFn: () => RemindersService.getCustomerSends(applicationId, page),
    placeholderData: keepPreviousData,
  });
}

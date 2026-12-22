'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type { SmsReminderSends } from '../../domain/smsReminderSends.model';
import { SmsRemindersService } from '../../infrastructure';

export function useSmsSends(page: number): UseQueryResult<SmsReminderSends> {
  return useQuery({
    queryKey: ['collections', 'smsSends', page],
    queryFn: () => SmsRemindersService.getSends(page),
    placeholderData: keepPreviousData,
  });
}

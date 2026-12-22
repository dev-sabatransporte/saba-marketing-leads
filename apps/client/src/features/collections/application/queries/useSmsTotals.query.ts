'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { SmsReminderTotals } from '../../domain/reminderSends.model';
import { SmsRemindersService } from '../../infrastructure';

export function useSmsTotals(): UseQueryResult<SmsReminderTotals> {
  return useQuery({
    queryKey: ['collections', 'smsTotals'],
    queryFn: () => SmsRemindersService.getTotals(),
  });
}

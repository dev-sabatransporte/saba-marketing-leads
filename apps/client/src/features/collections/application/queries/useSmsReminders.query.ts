'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { SmsReminders } from '../../domain/smsReminders.model';
import { SmsRemindersService } from '../../infrastructure';
import { remindersQueryKey } from './remindersQueryKeys';

export function useSmsReminders(): UseQueryResult<SmsReminders> {
  return useQuery({
    queryKey: remindersQueryKey('sms'),
    queryFn: () => SmsRemindersService.get(),
  });
}

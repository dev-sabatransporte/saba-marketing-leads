'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { SmsReminders } from '../../domain/smsReminders.model';
import { SmsRemindersService } from '../../infrastructure';

export const SMS_REMINDERS_QUERY_KEY = [
  'collections',
  'reminders',
  'sms',
] as const;

export function useSmsReminders(): UseQueryResult<SmsReminders> {
  return useQuery({
    queryKey: SMS_REMINDERS_QUERY_KEY,
    queryFn: () => SmsRemindersService.get(),
  });
}

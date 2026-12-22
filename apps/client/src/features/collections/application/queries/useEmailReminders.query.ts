'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { EmailReminders } from '../../domain/emailReminders.model';
import { EmailRemindersService } from '../../infrastructure';
import { remindersQueryKey } from './remindersQueryKeys';

export function useEmailReminders(): UseQueryResult<EmailReminders> {
  return useQuery({
    queryKey: remindersQueryKey('email'),
    queryFn: () => EmailRemindersService.get(),
  });
}

'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { PushReminders } from '../../domain/pushReminders.model';
import { PushRemindersService } from '../../infrastructure';
import { remindersQueryKey } from './remindersQueryKeys';

export function usePushReminders(): UseQueryResult<PushReminders> {
  return useQuery({
    queryKey: remindersQueryKey('push'),
    queryFn: () => PushRemindersService.get(),
  });
}

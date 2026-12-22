'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { RemindersToday } from '../../domain/collectionsIndicators.model';
import { CollectionsIndicatorsService } from '../../infrastructure';
import { homeQueryKeys } from './useInboxCounts.query';

export function useRemindersToday(): UseQueryResult<RemindersToday, Error> {
  return useQuery({
    queryKey: homeQueryKeys.remindersToday(),
    queryFn: () => CollectionsIndicatorsService.remindersToday(),
  });
}

'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { InboxCounts } from '../../domain/marketingIndicators.model';
import { MarketingIndicatorsService } from '../../infrastructure';

export const homeQueryKeys = {
  inboxCounts: () => ['home', 'inboxCounts'] as const,
  assistantWeek: () => ['home', 'assistantWeek'] as const,
  remindersToday: () => ['home', 'remindersToday'] as const,
};

export function useInboxCounts(): UseQueryResult<InboxCounts, Error> {
  return useQuery({
    queryKey: homeQueryKeys.inboxCounts(),
    queryFn: () => MarketingIndicatorsService.inboxCounts(),
  });
}

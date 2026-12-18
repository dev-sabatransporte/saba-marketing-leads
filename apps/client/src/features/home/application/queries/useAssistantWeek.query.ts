'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { AssistantWeek } from '../../domain/marketingIndicators.model';
import { MarketingIndicatorsService } from '../../infrastructure';
import { homeQueryKeys } from './useInboxCounts.query';

export function useAssistantWeek(): UseQueryResult<AssistantWeek, Error> {
  return useQuery({
    queryKey: homeQueryKeys.assistantWeek(),
    queryFn: () => MarketingIndicatorsService.assistantWeek(),
  });
}

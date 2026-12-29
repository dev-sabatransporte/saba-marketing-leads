'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import {
  type BulkSmsCampaigns,
  isInProgress,
} from '../../domain/bulkSms.model';
import { BulkSmsService } from '../../infrastructure';
import {
  BULK_SMS_CAMPAIGNS_QUERY_KEY,
  BULK_SMS_NEW_CAMPAIGNS_MS,
  BULK_SMS_PROGRESS_MS,
} from './bulkSmsQueryKeys';

/** Asks again on its own, more often while a campaign of the page is being sent. */
export function useBulkSmsCampaigns(
  page: number
): UseQueryResult<BulkSmsCampaigns> {
  return useQuery({
    queryKey: [...BULK_SMS_CAMPAIGNS_QUERY_KEY, page],
    queryFn: () => BulkSmsService.getCampaigns(page),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) =>
      state.data?.items.some(isInProgress)
        ? BULK_SMS_PROGRESS_MS
        : BULK_SMS_NEW_CAMPAIGNS_MS,
  });
}

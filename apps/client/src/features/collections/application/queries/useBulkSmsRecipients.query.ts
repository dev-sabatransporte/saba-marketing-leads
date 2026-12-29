'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import {
  type BulkSmsRecipients,
  type BulkSmsRecipientsFilters,
  isInProgress,
} from '../../domain/bulkSms.model';
import { BulkSmsService } from '../../infrastructure';
import { BULK_SMS_PROGRESS_MS } from './bulkSmsQueryKeys';

/**
 * Mount it once per campaign: the previous page shown while loading is of the
 * same one. Asks again on its own while the campaign is being sent.
 */
export function useBulkSmsRecipients(
  campaignId: string,
  page: number,
  filters: BulkSmsRecipientsFilters
): UseQueryResult<BulkSmsRecipients> {
  return useQuery({
    queryKey: [
      'collections',
      'bulkSms',
      'recipients',
      campaignId,
      page,
      filters,
    ],
    queryFn: () => BulkSmsService.getRecipients(campaignId, page, filters),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) =>
      state.data && isInProgress(state.data.campaign)
        ? BULK_SMS_PROGRESS_MS
        : false,
  });
}

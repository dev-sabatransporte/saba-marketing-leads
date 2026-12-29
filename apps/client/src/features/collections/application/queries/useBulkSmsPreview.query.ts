'use client';

import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { BulkSmsPreview } from '../../domain/bulkSms.model';
import { BulkSmsService } from '../../infrastructure';

export function useBulkSmsPreview(): UseQueryResult<BulkSmsPreview> {
  return useQuery({
    queryKey: ['collections', 'bulkSms', 'preview'],
    queryFn: () => BulkSmsService.getPreview(),
  });
}

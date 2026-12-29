'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BulkSmsService } from '../../infrastructure';
import { BULK_SMS_CAMPAIGNS_QUERY_KEY } from '../queries/bulkSmsQueryKeys';

export interface StartBulkSms {
  /** Texts every customer; cannot be undone. */
  start: (message: string) => Promise<void>;
  isStarting: boolean;
  isStarted: boolean;
  error: Error | null;
}

export function useStartBulkSms(): StartBulkSms {
  const queryClient = useQueryClient();
  const { mutateAsync, isPending, isSuccess, error } = useMutation({
    mutationFn: (message: string) => BulkSmsService.start(message),
    // Also after an error: the campaign may have started without Saba confirming it.
    // Not awaited: the answer does not depend on the list.
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: BULK_SMS_CAMPAIGNS_QUERY_KEY,
      });
    },
  });
  return {
    start: mutateAsync,
    isStarting: isPending,
    isStarted: isSuccess,
    error,
  };
}

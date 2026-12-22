'use client';

import {
  type UseMutationResult,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import type { SmsReminders } from '../../domain/smsReminders.model';
import { SMS_REMINDERS_QUERY_KEY } from '../queries/useSmsReminders.query';
import { UPCOMING_SMS_QUERY_KEY } from '../queries/useUpcomingSms.query';

/**
 * A change to the reminders. The API answers with what Saba saved, so it is
 * merged into the loaded reminders instead of asking for all of them again.
 */
export function useSmsRemindersChange<TInput, TSaved>(
  save: (input: TInput) => Promise<TSaved>,
  merge: (reminders: SmsReminders, saved: TSaved) => SmsReminders
): UseMutationResult<TSaved, Error, TInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: async (saved) => {
      // A read already on its way may bring what was there before the change.
      await queryClient.cancelQueries({ queryKey: SMS_REMINDERS_QUERY_KEY });
      queryClient.setQueryData<SmsReminders>(
        SMS_REMINDERS_QUERY_KEY,
        (reminders) => reminders && merge(reminders, saved)
      );
      // Who gets today's send, and its text, depend on any of these changes.
      // Not awaited: the change is already saved.
      void queryClient.invalidateQueries({ queryKey: UPCOMING_SMS_QUERY_KEY });
    },
  });
}

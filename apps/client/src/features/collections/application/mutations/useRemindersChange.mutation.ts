'use client';

import {
  type UseMutationResult,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ReminderChannel,
  ReminderRule,
  Reminders,
} from '../../domain/reminders.model';
import {
  remindersQueryKey,
  upcomingQueryKey,
} from '../queries/remindersQueryKeys';

/**
 * A change to the reminders of a channel. The API answers with what Saba saved,
 * so it is merged into the loaded reminders instead of asking for all of them again.
 */
export function useRemindersChange<
  TInput,
  TSaved,
  TStage extends ReminderRule = ReminderRule,
>(
  channel: ReminderChannel,
  save: (input: TInput) => Promise<TSaved>,
  merge: (reminders: Reminders<TStage>, saved: TSaved) => Reminders<TStage>
): UseMutationResult<TSaved, Error, TInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: async (saved) => {
      const queryKey = remindersQueryKey(channel);
      // A read already on its way may bring what was there before the change.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Reminders<TStage>>(
        queryKey,
        (reminders) => reminders && merge(reminders, saved)
      );
      // Who gets today's send, and its text, depend on any of these changes.
      // Not awaited: the change is already saved.
      void queryClient.invalidateQueries({
        queryKey: upcomingQueryKey(channel),
      });
    },
  });
}

'use client';

import type { ReminderChannel } from '../../domain/reminders.model';
import { RemindersService } from '../../infrastructure';
import { useRemindersChange } from './useRemindersChange.mutation';

export interface SetReminderChannel {
  setEnabled: (enabled: boolean) => void;
  isSaving: boolean;
  error: Error | null;
}

export function useSetReminderChannel(
  channel: ReminderChannel
): SetReminderChannel {
  const { mutate, isPending, error } = useRemindersChange(
    channel,
    (enabled: boolean) => RemindersService.setEnabled(channel, enabled),
    (reminders, enabled) => ({ ...reminders, enabled })
  );
  return { setEnabled: mutate, isSaving: isPending, error };
}

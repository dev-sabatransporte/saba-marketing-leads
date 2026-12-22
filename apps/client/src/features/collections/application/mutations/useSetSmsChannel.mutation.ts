'use client';

import { SmsRemindersService } from '../../infrastructure';
import { useSmsRemindersChange } from './useSmsRemindersChange.mutation';

export interface SetSmsChannel {
  setEnabled: (enabled: boolean) => void;
  isSaving: boolean;
  error: Error | null;
}

export function useSetSmsChannel(): SetSmsChannel {
  const { mutate, isPending, error } = useSmsRemindersChange(
    (enabled: boolean) => SmsRemindersService.setEnabled(enabled),
    (reminders, enabled) => ({ ...reminders, enabled })
  );
  return { setEnabled: mutate, isSaving: isPending, error };
}

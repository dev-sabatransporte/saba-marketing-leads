'use client';

import {
  type SmsReminderTemplate,
  withStage,
} from '../../domain/smsReminders.model';
import { SmsRemindersService } from '../../infrastructure';
import { useSmsRemindersChange } from './useSmsRemindersChange.mutation';

export interface SaveSmsTemplate {
  save: (message: string) => Promise<SmsReminderTemplate>;
  isSaved: boolean;
  error: Error | null;
}

export function useSaveSmsTemplate(slug: string): SaveSmsTemplate {
  const { mutateAsync, isSuccess, error } = useSmsRemindersChange(
    (message: string) => SmsRemindersService.saveTemplate(slug, message),
    withStage
  );
  return { save: mutateAsync, isSaved: isSuccess, error };
}

'use client';

import { withStage } from '../../domain/reminders.model';
import type {
  SmsReminderStage,
  SmsReminderTemplate,
} from '../../domain/smsReminders.model';
import { SmsRemindersService } from '../../infrastructure';
import { useRemindersChange } from './useRemindersChange.mutation';

export interface SaveSmsTemplate {
  save: (message: string) => Promise<SmsReminderTemplate>;
  isSaved: boolean;
  error: Error | null;
}

export function useSaveSmsTemplate(slug: string): SaveSmsTemplate {
  const { mutateAsync, isSuccess, error } = useRemindersChange<
    string,
    SmsReminderTemplate,
    SmsReminderStage
  >(
    'sms',
    (message) => SmsRemindersService.saveTemplate(slug, message),
    withStage
  );
  return { save: mutateAsync, isSaved: isSuccess, error };
}

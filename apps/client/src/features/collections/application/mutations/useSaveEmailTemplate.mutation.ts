'use client';

import type {
  EmailReminderStage,
  EmailReminderTemplate,
  EmailReminderTexts,
} from '../../domain/emailReminders.model';
import { withStage } from '../../domain/reminders.model';
import { EmailRemindersService } from '../../infrastructure';
import { useRemindersChange } from './useRemindersChange.mutation';

export interface SaveEmailTemplate {
  save: (texts: EmailReminderTexts) => Promise<EmailReminderTemplate>;
  isSaved: boolean;
  error: Error | null;
}

export function useSaveEmailTemplate(slug: string): SaveEmailTemplate {
  const { mutateAsync, isSuccess, error } = useRemindersChange<
    EmailReminderTexts,
    EmailReminderTemplate,
    EmailReminderStage
  >(
    'email',
    (texts) => EmailRemindersService.saveTemplate(slug, texts),
    withStage
  );
  return { save: mutateAsync, isSaved: isSuccess, error };
}

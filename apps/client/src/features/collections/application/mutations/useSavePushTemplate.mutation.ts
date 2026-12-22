'use client';

import type {
  PushReminderStage,
  PushReminderTemplate,
  PushReminderTexts,
} from '../../domain/pushReminders.model';
import { withStage } from '../../domain/reminders.model';
import { PushRemindersService } from '../../infrastructure';
import { useRemindersChange } from './useRemindersChange.mutation';

export interface SavePushTemplate {
  save: (texts: PushReminderTexts) => Promise<PushReminderTemplate>;
  isSaved: boolean;
  error: Error | null;
}

export function useSavePushTemplate(slug: string): SavePushTemplate {
  const { mutateAsync, isSuccess, error } = useRemindersChange<
    PushReminderTexts,
    PushReminderTemplate,
    PushReminderStage
  >(
    'push',
    (texts) => PushRemindersService.saveTemplate(slug, texts),
    withStage
  );
  return { save: mutateAsync, isSaved: isSuccess, error };
}

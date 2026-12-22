'use client';

import {
  keepPreviousData,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type {
  EmailReminderPreview,
  EmailReminderTexts,
} from '../../domain/emailReminders.model';
import { EmailRemindersService } from '../../infrastructure';

/** Mount it once per stage: the email shown while loading is of its own. */
export function useEmailPreview(
  slug: string,
  { subject, intro }: EmailReminderTexts
): UseQueryResult<EmailReminderPreview> {
  return useQuery({
    queryKey: ['collections', 'emailPreview', slug, subject, intro],
    queryFn: () => EmailRemindersService.preview(slug, { subject, intro }),
    placeholderData: keepPreviousData,
  });
}

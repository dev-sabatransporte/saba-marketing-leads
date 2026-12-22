'use client';

import { useMutation } from '@tanstack/react-query';
import type { ReminderChannel } from '../../domain/reminders.model';
import { RemindersService } from '../../infrastructure';

export interface SendReminderTest {
  send: () => void;
  isSending: boolean;
  sentTo: string | undefined;
  error: Error | null;
}

export function useSendReminderTest(
  channel: ReminderChannel,
  slug: string
): SendReminderTest {
  const { mutate, isPending, data, error } = useMutation({
    mutationFn: () => RemindersService.sendTest(channel, slug),
  });
  return { send: () => mutate(), isSending: isPending, sentTo: data, error };
}

'use client';

import { useMutation } from '@tanstack/react-query';
import { SmsRemindersService } from '../../infrastructure';

export interface SendSmsTest {
  send: () => void;
  isSending: boolean;
  sentTo: string | undefined;
  error: Error | null;
}

export function useSendSmsTest(slug: string): SendSmsTest {
  const { mutate, isPending, data, error } = useMutation({
    mutationFn: () => SmsRemindersService.sendTest(slug),
  });
  return { send: () => mutate(), isSending: isPending, sentTo: data, error };
}

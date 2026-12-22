'use client';

import React from 'react';
import { useSaveSmsTemplate } from '../../application/mutations/useSaveSmsTemplate.mutation';
import { useSendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import type { SmsReminderStage } from '../../domain/smsReminders.model';
import { SmsTemplateForm } from '../components/SmsTemplateForm';

/** Mount it with the slug as `key`: the draft and the notices are of one stage. */
export function SmsTemplateCard({
  stage,
  channelEnabled,
  controls,
}: {
  stage: SmsReminderStage;
  channelEnabled: boolean;
  controls: React.ReactNode;
}): React.JSX.Element {
  const { save, isSaved, error } = useSaveSmsTemplate(stage.slug);
  const test = useSendReminderTest('sms', stage.slug);

  async function saveMessage(message: string): Promise<string | null> {
    // The error is shown from the mutation state.
    const saved = await save(message).catch(() => null);
    return saved && saved.message;
  }

  return (
    <SmsTemplateForm
      stage={stage}
      controls={controls}
      channelEnabled={channelEnabled}
      test={test}
      isSaved={isSaved}
      error={error}
      onSubmit={saveMessage}
    />
  );
}

'use client';

import React from 'react';
import { useSavePushTemplate } from '../../application/mutations/useSavePushTemplate.mutation';
import { useSendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import type { PushReminderStage } from '../../domain/pushReminders.model';
import { PushTemplateForm } from '../components/PushTemplateForm';

/** Mount it with the slug as `key`: the draft and the notices are of one stage. */
export function PushTemplateCard({
  stage,
  channelEnabled,
  controls,
}: {
  stage: PushReminderStage;
  channelEnabled: boolean;
  controls: React.ReactNode;
}): React.JSX.Element {
  const { save, isSaved, error } = useSavePushTemplate(stage.slug);
  const test = useSendReminderTest('push', stage.slug);

  return (
    <PushTemplateForm
      stage={stage}
      controls={controls}
      channelEnabled={channelEnabled}
      test={test}
      isSaved={isSaved}
      error={error}
      // The error is shown from the mutation state.
      onSubmit={(texts) => save(texts).catch(() => null)}
    />
  );
}

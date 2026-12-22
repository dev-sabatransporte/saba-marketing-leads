'use client';

import React from 'react';
import { useSaveEmailTemplate } from '../../application/mutations/useSaveEmailTemplate.mutation';
import { useSendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import type { EmailReminderStage } from '../../domain/emailReminders.model';
import { EmailTemplateForm } from '../components/EmailTemplateForm';
import { EmailPreview } from './EmailPreview';

/** Mount it with the slug as `key`: the draft and the notices are of one stage. */
export function EmailTemplateCard({
  stage,
  channelEnabled,
  controls,
}: {
  stage: EmailReminderStage;
  channelEnabled: boolean;
  controls: React.ReactNode;
}): React.JSX.Element {
  const { save, isSaved, error } = useSaveEmailTemplate(stage.slug);
  const test = useSendReminderTest('email', stage.slug);

  return (
    <EmailTemplateForm
      stage={stage}
      controls={controls}
      channelEnabled={channelEnabled}
      test={test}
      isSaved={isSaved}
      error={error}
      renderPreview={(draft) => (
        <EmailPreview slug={stage.slug} draft={draft} />
      )}
      // The error is shown from the mutation state.
      onSubmit={(texts) => save(texts).catch(() => null)}
    />
  );
}

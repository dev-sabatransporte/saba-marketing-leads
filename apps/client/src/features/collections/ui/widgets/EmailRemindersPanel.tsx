'use client';

import React from 'react';
import { useEmailReminders } from '../../application/queries/useEmailReminders.query';
import { EmailTemplateCard } from './EmailTemplateCard';
import { RemindersPanel } from './RemindersPanel';

export function EmailRemindersPanel(): React.JSX.Element {
  return (
    <RemindersPanel
      channel="email"
      reminders={useEmailReminders()}
      renderTemplate={(props) => (
        <EmailTemplateCard key={props.stage.slug} {...props} />
      )}
    />
  );
}

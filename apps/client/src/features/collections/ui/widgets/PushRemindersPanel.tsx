'use client';

import React from 'react';
import { usePushReminders } from '../../application/queries/usePushReminders.query';
import { PushTemplateCard } from './PushTemplateCard';
import { RemindersPanel } from './RemindersPanel';
import { ReminderTotalsCard } from './ReminderTotalsCard';

export function PushRemindersPanel(): React.JSX.Element {
  return (
    <RemindersPanel
      channel="push"
      reminders={usePushReminders()}
      totals={<ReminderTotalsCard channel="push" />}
      renderTemplate={(props) => (
        <PushTemplateCard key={props.stage.slug} {...props} />
      )}
    />
  );
}

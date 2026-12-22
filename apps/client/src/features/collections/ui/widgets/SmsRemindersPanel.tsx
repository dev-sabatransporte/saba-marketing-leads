'use client';

import React from 'react';
import { useSmsReminders } from '../../application/queries/useSmsReminders.query';
import { RemindersPanel } from './RemindersPanel';
import { ReminderTotalsCard } from './ReminderTotalsCard';
import { SmsTemplateCard } from './SmsTemplateCard';

export function SmsRemindersPanel(): React.JSX.Element {
  return (
    <RemindersPanel
      channel="sms"
      reminders={useSmsReminders()}
      totals={<ReminderTotalsCard channel="sms" />}
      renderTemplate={(props) => (
        <SmsTemplateCard key={props.stage.slug} {...props} />
      )}
    />
  );
}

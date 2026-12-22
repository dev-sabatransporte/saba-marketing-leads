'use client';

import React from 'react';
import { useSmsReminders } from '../../application/queries/useSmsReminders.query';
import { RemindersPanel } from './RemindersPanel';
import { SmsTemplateCard } from './SmsTemplateCard';
import { SmsTotals } from './SmsTotals';

export function SmsRemindersPanel(): React.JSX.Element {
  return (
    <RemindersPanel
      channel="sms"
      reminders={useSmsReminders()}
      totals={<SmsTotals />}
      renderTemplate={(props) => (
        <SmsTemplateCard key={props.stage.slug} {...props} />
      )}
    />
  );
}

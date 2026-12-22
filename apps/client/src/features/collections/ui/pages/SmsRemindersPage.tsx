import React from 'react';
import { PageShell } from '@/shared/ui/components/PageShell';
import { SmsRemindersPanel } from '../widgets/SmsRemindersPanel';

export function SmsRemindersPage(): React.JSX.Element {
  return (
    <PageShell>
      <SmsRemindersPanel />
    </PageShell>
  );
}

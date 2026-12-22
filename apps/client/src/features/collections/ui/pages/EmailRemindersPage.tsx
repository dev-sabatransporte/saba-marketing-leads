import React from 'react';
import { PageShell } from '@/shared/ui/components/PageShell';
import { EmailRemindersPanel } from '../widgets/EmailRemindersPanel';

export function EmailRemindersPage(): React.JSX.Element {
  return (
    <PageShell>
      <EmailRemindersPanel />
    </PageShell>
  );
}

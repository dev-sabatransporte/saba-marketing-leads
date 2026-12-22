import React from 'react';
import { PageShell } from '@/shared/ui/components/PageShell';
import { PushRemindersPanel } from '../widgets/PushRemindersPanel';

export function PushRemindersPage(): React.JSX.Element {
  return (
    <PageShell>
      <PushRemindersPanel />
    </PageShell>
  );
}

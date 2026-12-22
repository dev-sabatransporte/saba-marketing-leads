import type { Metadata } from 'next';
import { SectionGate } from '@/features/auth/ui/widgets/SectionGate';
import { PushRemindersPage } from '@/features/collections/ui/pages/PushRemindersPage';

export const metadata: Metadata = {
  title: 'Recordatorios por push · Saba Marketing Leads',
};

export default function Page() {
  return (
    <SectionGate permission="collections:push_reminders">
      <PushRemindersPage />
    </SectionGate>
  );
}

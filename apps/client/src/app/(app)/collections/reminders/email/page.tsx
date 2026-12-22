import type { Metadata } from 'next';
import { SectionGate } from '@/features/auth/ui/widgets/SectionGate';
import { EmailRemindersPage } from '@/features/collections/ui/pages/EmailRemindersPage';

export const metadata: Metadata = {
  title: 'Recordatorios por email · Saba Marketing Leads',
};

export default function Page() {
  return (
    <SectionGate permission="collections:email_reminders">
      <EmailRemindersPage />
    </SectionGate>
  );
}

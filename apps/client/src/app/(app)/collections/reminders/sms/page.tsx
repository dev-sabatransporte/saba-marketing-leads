import type { Metadata } from 'next';
import { SectionGate } from '@/features/auth/ui/widgets/SectionGate';
import { SmsRemindersPage } from '@/features/collections/ui/pages/SmsRemindersPage';

export const metadata: Metadata = {
  title: 'Recordatorios por SMS · Saba Marketing Leads',
};

export default function Page() {
  return (
    <SectionGate permission="collections:sms_reminders">
      <SmsRemindersPage />
    </SectionGate>
  );
}

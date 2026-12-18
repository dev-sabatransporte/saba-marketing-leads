import type { Metadata } from 'next';
import { PermissionGate } from '@/features/auth/ui/widgets/PermissionGate';
import { SystemStatusPage } from '@/features/systemStatus/ui/pages/SystemStatusPage';

export const metadata: Metadata = {
  title: 'Estado del sistema · Saba Marketing Leads',
};

export default function Page() {
  return (
    <PermissionGate permission="assistant:manage">
      <SystemStatusPage />
    </PermissionGate>
  );
}

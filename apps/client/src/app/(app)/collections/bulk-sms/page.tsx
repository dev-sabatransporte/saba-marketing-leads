import type { Metadata } from 'next';
import { PermissionGate } from '@/features/auth/ui/widgets/PermissionGate';
import { BulkSmsPage } from '@/features/collections/ui/pages/BulkSmsPage';
import { BulkSmsComposer } from '@/features/collections/ui/widgets/BulkSmsComposer';

export const metadata: Metadata = {
  title: 'SMS masivo · Saba Marketing Leads',
};

export default function Page() {
  return (
    <BulkSmsPage
      composer={
        <PermissionGate fallback={null} permission="collections:bulk_sms">
          <BulkSmsComposer />
        </PermissionGate>
      }
    />
  );
}

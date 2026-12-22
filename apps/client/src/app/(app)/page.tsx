import type { Metadata } from 'next';
import { PermissionGate } from '@/features/auth/ui/widgets/PermissionGate';
import { HomePage } from '@/features/home/ui/pages/HomePage';
import { AssistantWeekIndicators } from '@/features/home/ui/widgets/AssistantWeekIndicators';
import { CollectionsCard } from '@/features/home/ui/widgets/CollectionsCard';
import { MarketingCard } from '@/features/home/ui/widgets/MarketingCard';
import { RemindersTodayIndicators } from '@/features/home/ui/widgets/RemindersTodayIndicators';

export const metadata: Metadata = { title: 'Inicio · Saba Marketing Leads' };

export default function Page() {
  return (
    <HomePage>
      <PermissionGate fallback={null} permission="collections:access">
        <CollectionsCard>
          <RemindersTodayIndicators />
        </CollectionsCard>
      </PermissionGate>
      <PermissionGate fallback={null} permission="marketing:access">
        <MarketingCard>
          <PermissionGate fallback={null} permission="assistant:manage">
            <AssistantWeekIndicators />
          </PermissionGate>
        </MarketingCard>
      </PermissionGate>
    </HomePage>
  );
}

import type { Metadata } from 'next';
import { CollectionsPage } from '@/features/collections/ui/pages/CollectionsPage';

export const metadata: Metadata = { title: 'Cobranza · Saba Marketing Leads' };

export default function Page() {
  return <CollectionsPage />;
}

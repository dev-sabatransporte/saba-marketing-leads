import type React from 'react';
import { SectionGate } from '@/features/auth/ui/widgets/SectionGate';

export default function CollectionsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return <SectionGate permission="collections:access">{children}</SectionGate>;
}

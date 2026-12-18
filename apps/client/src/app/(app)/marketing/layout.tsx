import type React from 'react';
import { SectionGate } from '@/features/auth/ui/widgets/SectionGate';

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return <SectionGate permission="marketing:access">{children}</SectionGate>;
}

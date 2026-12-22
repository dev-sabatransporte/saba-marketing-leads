'use client';

import type { TPermission } from '@repo/schemas';
import { useRouter } from 'next/navigation';
import React from 'react';
import { useSessionUser } from '../../application/queries/useSessionUser.query';

/**
 * Wraps a whole section (Cobranza, Mercadeo) or one of its screens: whoever
 * lacks its access is sent to Home instead of landing on a screen the API would
 * reject piece by piece.
 * Nothing renders until the session user arrives.
 */
export function SectionGate({
  permission,
  children,
}: {
  permission: TPermission;
  children: React.ReactNode;
}): React.JSX.Element | null {
  const user = useSessionUser();
  const router = useRouter();
  const allowed = user.data?.permissions.includes(permission) ?? false;
  // Without knowing who it is, Home is still better than a blank section.
  const denied = user.isError || (user.isSuccess && !allowed);

  React.useEffect(() => {
    if (denied) router.replace('/');
  }, [denied, router]);

  return allowed ? <>{children}</> : null;
}

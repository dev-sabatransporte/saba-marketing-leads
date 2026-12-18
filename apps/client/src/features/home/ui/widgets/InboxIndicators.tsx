'use client';

import React from 'react';
import { useInboxCounts } from '../../application/queries/useInboxCounts.query';
import { Indicator } from '../components/Indicator';
import { IndicatorError } from '../components/IndicatorError';

export function InboxIndicators(): React.JSX.Element {
  const { data, error } = useInboxCounts();

  if (error) {
    return <IndicatorError>No se pudieron cargar los chats.</IndicatorError>;
  }
  return (
    <dl className="grid grid-cols-2 gap-3">
      <Indicator label="Chats abiertos" value={data?.open ?? null} />
      <Indicator label="Necesitan asesor" value={data?.needsAgent ?? null} />
    </dl>
  );
}

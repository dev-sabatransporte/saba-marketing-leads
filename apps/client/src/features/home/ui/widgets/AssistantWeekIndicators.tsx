'use client';

import React from 'react';
import { useAssistantWeek } from '../../application/queries/useAssistantWeek.query';
import { Indicator } from '../components/Indicator';
import { IndicatorError } from '../components/IndicatorError';

/** Only for whoever manages the assistant: the same figures as its settings. */
export function AssistantWeekIndicators(): React.JSX.Element {
  const { data, error } = useAssistantWeek();
  const titleId = React.useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h3 id={titleId} className="font-medium text-muted-foreground text-xs">
        Asistente · últimos 7 días
      </h3>
      {error ? (
        <IndicatorError>
          No se pudo cargar el resumen del asistente.
        </IndicatorError>
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          <Indicator label="Atendidas" value={data?.conversations ?? null} />
          <Indicator
            label="Resueltas sin persona"
            value={data?.resolvedWithoutPerson ?? null}
          />
        </dl>
      )}
    </section>
  );
}

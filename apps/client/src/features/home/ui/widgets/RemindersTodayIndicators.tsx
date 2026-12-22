'use client';

import React from 'react';
import { useRemindersToday } from '../../application/queries/useRemindersToday.query';
import type { RemindersToday } from '../../domain/collectionsIndicators.model';
import { Indicator } from '../components/Indicator';
import { IndicatorError } from '../components/IndicatorError';

const CHANNELS: { channel: keyof RemindersToday; name: string }[] = [
  { channel: 'sms', name: 'SMS' },
  { channel: 'email', name: 'Emails' },
  { channel: 'push', name: 'Push' },
];

/** `links`: the way into each channel, already behind its permission. */
export function RemindersTodayIndicators({
  links,
}: {
  links: Record<keyof RemindersToday, React.ReactNode>;
}): React.JSX.Element {
  const { data, error } = useRemindersToday();
  const titleId = React.useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h3 id={titleId} className="font-medium text-muted-foreground text-xs">
        Recordatorios de pago · hoy
      </h3>
      {error ? (
        <IndicatorError>
          No se pudieron cargar los recordatorios de hoy.
        </IndicatorError>
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          {CHANNELS.map(({ channel, name }) => (
            <React.Fragment key={channel}>
              <Indicator
                label={`${name} enviados`}
                value={data?.[channel].sent ?? null}
                link={links[channel]}
              />
              <Indicator
                label={`${name} fallidos`}
                value={data?.[channel].failed ?? null}
                link={links[channel]}
              />
            </React.Fragment>
          ))}
        </dl>
      )}
    </section>
  );
}

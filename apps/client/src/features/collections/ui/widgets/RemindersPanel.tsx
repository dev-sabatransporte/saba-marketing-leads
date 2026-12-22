'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import React from 'react';
import { AlertBanner } from '@/shared/ui/components/form/AlertBanner';
import { PageHeader } from '@/shared/ui/components/PageHeader';
import { useUpdateReminderRule } from '../../application/mutations/useUpdateReminderRule.mutation';
import type {
  ReminderChannel,
  ReminderRule,
  Reminders,
} from '../../domain/reminders.model';
import { CHANNEL_TEXTS } from '../channelTexts';
import { ReminderChannelSwitch } from '../components/ReminderChannelSwitch';
import { ReminderStageControls } from '../components/ReminderStageControls';
import { ReminderStageList } from '../components/ReminderStageList';
import { ReminderSendTabs } from './ReminderSendTabs';

/** The screen of a channel: what is the same in all of them, around its template. */
export function RemindersPanel<TStage extends ReminderRule>({
  channel,
  reminders: { data: reminders, isPending, error },
  totals,
  renderTemplate,
}: {
  channel: ReminderChannel;
  reminders: UseQueryResult<Reminders<TStage>>;
  totals?: React.ReactNode;
  /** The template of the chosen stage, with the slug as its `key`. */
  renderTemplate: (props: {
    stage: TStage;
    channelEnabled: boolean;
    controls: React.ReactNode;
  }) => React.ReactNode;
}): React.JSX.Element {
  const { name: channelName, offNote } = CHANNEL_TEXTS[channel];
  const time = useUpdateReminderRule(channel);
  const toggle = useUpdateReminderRule(channel);
  const [chosenSlug, setChosenSlug] = React.useState<string>();
  const selected =
    reminders?.stages.find((stage) => stage.slug === chosenSlug) ??
    reminders?.stages[0];

  function failureMessage(failure: NonNullable<typeof time.failure>): string {
    const stage = reminders?.stages.find(({ slug }) => slug === failure.slug);
    return `${stage?.label ?? 'Etapa'}: ${failure.error.message || 'No se pudo guardar el cambio.'}`;
  }

  return (
    <>
      <PageHeader
        actions={
          reminders && (
            <ReminderChannelSwitch
              channel={channel}
              enabled={reminders.enabled}
            />
          )
        }
        subtitle="Servicio, plantillas, hora de envío (Caracas) y activación por etapa."
        title={`Recordatorios por ${channelName}`}
      />
      {isPending && (
        <p className="text-muted-foreground text-sm">Cargando recordatorios…</p>
      )}
      {error && <AlertBanner message={error.message} />}
      {reminders && !reminders.enabled && (
        <AlertBanner
          message={`El servicio ${channelName} está apagado: no sale ningún recordatorio ni prueba hasta que lo enciendas.${offNote ? ` ${offNote}` : ''}`}
          variant="warning"
        />
      )}
      {time.failure && <AlertBanner message={failureMessage(time.failure)} />}
      {toggle.failure && (
        <AlertBanner message={failureMessage(toggle.failure)} />
      )}
      {reminders && (
        <div className="flex flex-col gap-4">
          {totals}
          <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
            <ReminderStageList
              stages={reminders.stages}
              selectedSlug={selected?.slug}
              onSelect={setChosenSlug}
            />
            {selected &&
              renderTemplate({
                stage: selected,
                channelEnabled: reminders.enabled,
                controls: (
                  <ReminderStageControls
                    rule={selected}
                    time={time}
                    toggle={toggle}
                  />
                ),
              })}
          </div>
          {selected && (
            <ReminderSendTabs
              channel={channel}
              rule={selected}
              channelEnabled={reminders.enabled}
            />
          )}
        </div>
      )}
    </>
  );
}

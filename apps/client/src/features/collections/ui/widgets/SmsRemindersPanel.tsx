'use client';

import React from 'react';
import { AlertBanner } from '@/shared/ui/components/form/AlertBanner';
import { PageHeader } from '@/shared/ui/components/PageHeader';
import { useUpdateSmsRule } from '../../application/mutations/useUpdateSmsRule.mutation';
import { useSmsReminders } from '../../application/queries/useSmsReminders.query';
import { SmsChannelSwitch } from '../components/SmsChannelSwitch';
import { SmsStageControls } from '../components/SmsStageControls';
import { SmsStageList } from '../components/SmsStageList';
import { SmsSendTabs } from './SmsSendTabs';
import { SmsTemplateCard } from './SmsTemplateCard';
import { SmsTotals } from './SmsTotals';

export function SmsRemindersPanel(): React.JSX.Element {
  const { data: reminders, isPending, error } = useSmsReminders();
  const time = useUpdateSmsRule();
  const toggle = useUpdateSmsRule();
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
        actions={reminders && <SmsChannelSwitch enabled={reminders.enabled} />}
        subtitle="Servicio, plantillas, hora de envío (Caracas) y activación por etapa."
        title="Recordatorios por SMS"
      />
      {isPending && (
        <p className="text-muted-foreground text-sm">Cargando recordatorios…</p>
      )}
      {error && <AlertBanner message={error.message} />}
      {reminders && !reminders.enabled && (
        <AlertBanner
          message="El servicio SMS está apagado: no sale ningún recordatorio ni prueba hasta que lo enciendas."
          variant="warning"
        />
      )}
      {time.failure && <AlertBanner message={failureMessage(time.failure)} />}
      {toggle.failure && (
        <AlertBanner message={failureMessage(toggle.failure)} />
      )}
      {reminders && (
        <div className="flex flex-col gap-4">
          <SmsTotals />
          <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
            <SmsStageList
              stages={reminders.stages}
              selectedSlug={selected?.slug}
              onSelect={setChosenSlug}
            />
            {selected && (
              <SmsTemplateCard
                key={selected.slug}
                stage={selected}
                channelEnabled={reminders.enabled}
                controls={
                  <SmsStageControls
                    rule={selected}
                    time={time}
                    toggle={toggle}
                  />
                }
              />
            )}
          </div>
          {selected && (
            <SmsSendTabs rule={selected} channelEnabled={reminders.enabled} />
          )}
        </div>
      )}
    </>
  );
}

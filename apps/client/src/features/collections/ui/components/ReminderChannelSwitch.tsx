'use client';

import { Label } from '@repo/ui/components/label';
import { Switch } from '@repo/ui/components/switch';
import React from 'react';
import { useSetReminderChannel } from '../../application/mutations/useSetReminderChannel.mutation';
import type { ReminderChannel } from '../../domain/reminders.model';
import { CHANNEL_TEXTS } from '../channelTexts';
import { ChangeError } from './ChangeError';

/** The switch of the whole channel; saves as soon as it is flipped. */
export function ReminderChannelSwitch({
  channel,
  enabled,
}: {
  channel: ReminderChannel;
  enabled: boolean;
}): React.JSX.Element {
  const { setEnabled, isSaving, error } = useSetReminderChannel(channel);
  const id = React.useId();

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-2">
        <Switch
          id={id}
          checked={enabled}
          disabled={isSaving}
          onCheckedChange={(value) => setEnabled(value)}
        />
        <Label htmlFor={id} className="text-xs">
          {`Servicio ${CHANNEL_TEXTS[channel].name} ${enabled ? 'activo' : 'inactivo'}`}
        </Label>
      </div>
      <ChangeError error={error} />
    </div>
  );
}

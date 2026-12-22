'use client';

import { Label } from '@repo/ui/components/label';
import { Switch } from '@repo/ui/components/switch';
import React from 'react';
import { useSetSmsChannel } from '../../application/mutations/useSetSmsChannel.mutation';
import { ChangeError } from './ChangeError';

/** The switch of the whole channel; saves as soon as it is flipped. */
export function SmsChannelSwitch({
  enabled,
}: {
  enabled: boolean;
}): React.JSX.Element {
  const { setEnabled, isSaving, error } = useSetSmsChannel();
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
          {enabled ? 'Servicio SMS activo' : 'Servicio SMS inactivo'}
        </Label>
      </div>
      <ChangeError error={error} />
    </div>
  );
}

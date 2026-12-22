'use client';

import { Input } from '@repo/ui/components/input';
import { Label } from '@repo/ui/components/label';
import { Switch } from '@repo/ui/components/switch';
import React from 'react';
import type { UpdateReminderRule } from '../../application/mutations/useUpdateReminderRule.mutation';
import type { ReminderRule } from '../../domain/reminders.model';

/** When the chosen stage goes out and whether it does; each saves alone. */
export function ReminderStageControls({
  rule,
  time,
  toggle,
}: {
  rule: ReminderRule;
  // Apart, so saving the time does not disable the switch just being clicked.
  time: UpdateReminderRule;
  toggle: UpdateReminderRule;
}): React.JSX.Element {
  const timeId = React.useId();
  const toggleId = React.useId();

  // On blur and not on change: typing a time goes through others on the way.
  function saveTime(event: React.FocusEvent<HTMLInputElement>): void {
    const input = event.currentTarget;
    const restore = () => {
      input.value = rule.sendTime;
    };
    if (!input.value) restore();
    if (input.value === rule.sendTime) return;
    time.update(rule.slug, { sendTime: input.value }, { onError: restore });
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Label
          htmlFor={timeId}
          className="whitespace-nowrap font-normal text-muted-foreground text-xs"
        >
          Hora (Caracas)
        </Label>
        <Input
          // Remounts with the time that was saved.
          key={rule.sendTime}
          id={timeId}
          type="time"
          className="h-8 w-28 text-xs md:text-xs"
          defaultValue={rule.sendTime}
          disabled={time.savingSlug === rule.slug}
          onBlur={saveTime}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            // It would also submit the template, the form it sits in.
            event.preventDefault();
            event.currentTarget.blur();
          }}
        />
      </div>
      <div className="flex items-center gap-2">
        <Switch
          id={toggleId}
          checked={rule.enabled}
          disabled={toggle.savingSlug === rule.slug}
          onCheckedChange={(enabled) => toggle.update(rule.slug, { enabled })}
        />
        <Label
          htmlFor={toggleId}
          className="font-normal text-muted-foreground text-xs"
        >
          Activo
        </Label>
      </div>
    </>
  );
}

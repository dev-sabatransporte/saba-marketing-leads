import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import { cn } from '@repo/ui/lib/utils';
import React from 'react';
import type { SmsReminderStage } from '../../domain/smsReminders.model';

/** The stages with their time and state; the chosen one opens beside it. */
export function SmsStageList({
  stages,
  selectedSlug,
  onSelect,
}: {
  stages: SmsReminderStage[];
  selectedSlug: string | undefined;
  onSelect: (slug: string) => void;
}): React.JSX.Element {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex border-b px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">Etapas</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 p-2">
        {stages.map((stage) => {
          const selected = stage.slug === selectedSlug;
          return (
            <button
              key={stage.slug}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(stage.slug)}
              className={cn(
                'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
                selected
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent'
              )}
            >
              <span className="font-medium text-xs">{stage.label}</span>
              <span
                className={cn(
                  'shrink-0 text-[11px] tabular-nums',
                  selected ? 'opacity-75' : 'text-muted-foreground'
                )}
              >
                {`${stage.sendTime} · ${stage.enabled ? 'ON' : 'OFF'}`}
              </span>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import React from 'react';

/** The notification on a lock screen at its send time, already filled with the sample data. */
export function PushPreview({
  sendTime,
  title,
  message,
}: {
  sendTime: string;
  title: string;
  message: string;
}): React.JSX.Element {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex border-b px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">Vista previa</CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <div className="min-h-90 rounded-4xl bg-linear-to-b from-foreground/80 to-foreground px-4 pt-10 pb-16 text-background">
          <p className="text-center font-light text-4xl tabular-nums opacity-80">
            {sendTime}
          </p>
          <p className="mb-6 text-center text-xs opacity-60">
            Recordatorio de cobranza
          </p>
          <div
            data-testid="push-preview"
            className="rounded-2xl bg-background/85 px-3 py-2.5 text-foreground shadow-sm"
          >
            <div className="mb-1 flex items-center gap-2 text-muted-foreground text-xs">
              <img
                alt=""
                className="size-5 rounded-md"
                height={305}
                src="/logos/iso.png"
                width={305}
              />
              <span className="font-medium">SABA MOTOS</span>
              <span className="ml-auto">ahora</span>
            </div>
            <p className="break-words font-semibold text-sm">{title || '—'}</p>
            <p className="whitespace-pre-wrap break-words text-sm">
              {message || '—'}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

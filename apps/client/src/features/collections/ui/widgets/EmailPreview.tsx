'use client';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import { cn } from '@repo/ui/lib/utils';
import React from 'react';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { AlertBanner } from '@/shared/ui/components/form/AlertBanner';
import { useEmailPreview } from '../../application/queries/useEmailPreview.query';
import type { EmailReminderTexts } from '../../domain/emailReminders.model';

/** Saba renders the email, so it is asked for once the typing stops. */
const TYPING_PAUSE_MS = 400;

/** Mount it with the slug as `key`: the previous email is of one stage. */
export function EmailPreview({
  slug,
  draft,
}: {
  slug: string;
  draft: EmailReminderTexts;
}): React.JSX.Element {
  const subject = useDebouncedValue(draft.subject, TYPING_PAUSE_MS);
  const intro = useDebouncedValue(draft.intro, TYPING_PAUSE_MS);
  const {
    data: preview,
    error,
    isPlaceholderData,
  } = useEmailPreview(slug, { subject, intro });
  const outdated =
    isPlaceholderData || subject !== draft.subject || intro !== draft.intro;

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex items-center justify-between border-b px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">Vista previa</CardTitle>
        {preview && outdated && (
          <span className="text-muted-foreground text-xs">Actualizando…</span>
        )}
      </CardHeader>
      <CardContent className="p-3">
        {error && <AlertBanner message={error.message} />}
        {!preview && !error && (
          <p className="text-muted-foreground text-sm">Cargando…</p>
        )}
        {preview && (
          <iframe
            title="Vista previa del correo"
            // No scripts and no access to the panel: it is HTML from outside.
            sandbox=""
            srcDoc={preview.html}
            className={cn(
              'h-160 w-full rounded-md border bg-card transition-opacity',
              outdated && 'opacity-60'
            )}
          />
        )}
      </CardContent>
    </Card>
  );
}

import { Button } from '@repo/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import { cn } from '@repo/ui/lib/utils';
import { FlaskConical, Loader2, type LucideIcon, Save } from 'lucide-react';
import React from 'react';
import type { SendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import { ChangeError } from './ChangeError';

/** The card of a stage's template: its bar and its notices. Goes inside the form. */
export function ReminderTemplateFrame({
  title,
  description,
  icon: Icon,
  controls,
  controlsBelow = false,
  testLabel,
  test,
  channelEnabled,
  form: { isDirty, isValid, isSubmitting },
  isSaved,
  error,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  /** The stage's own controls, in the same bar as the form's buttons. */
  controls: React.ReactNode;
  /** Keeps the bar under the description, however wide the card is. */
  controlsBelow?: boolean;
  testLabel: string;
  /** Saba sends the saved template to its own test recipient, never to a customer. */
  test: SendReminderTest;
  channelEnabled: boolean;
  form: { isDirty: boolean; isValid: boolean; isSubmitting: boolean };
  isSaved: boolean;
  error: Error | null;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <Card className="@container h-full gap-0 overflow-hidden py-0">
      <CardHeader
        className={cn(
          'flex flex-col gap-3 border-b px-4 py-3 [.border-b]:pb-3',
          !controlsBelow &&
            '@3xl:flex-row @3xl:items-start @3xl:justify-between'
        )}
      >
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            {title}
          </CardTitle>
          <CardDescription className="mt-1 text-xs">
            {description}
          </CardDescription>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {controls}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8"
            disabled={!channelEnabled || isDirty || test.isSending}
            onClick={test.send}
          >
            {test.isSending ? (
              <Loader2 className="animate-spin" />
            ) : (
              <FlaskConical />
            )}
            {testLabel}
          </Button>
          <Button
            type="submit"
            size="sm"
            className="h-8"
            disabled={!isDirty || !isValid || isSubmitting}
          >
            {isSubmitting ? <Loader2 className="animate-spin" /> : <Save />}
            Guardar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 p-4">
        {children}
        {channelEnabled && isDirty && (
          <p className="text-muted-foreground text-xs">
            Guarda la plantilla para probarla.
          </p>
        )}
        {isSaved && !isDirty && (
          <p role="status" className="text-muted-foreground text-sm">
            Plantilla guardada.
          </p>
        )}
        {test.sentTo && (
          <p role="status" className="text-muted-foreground text-sm">
            {`Prueba enviada a ${test.sentTo}.`}
          </p>
        )}
        <ChangeError error={error} />
        <ChangeError error={test.error} />
      </CardContent>
    </Card>
  );
}

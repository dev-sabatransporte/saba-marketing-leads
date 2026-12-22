'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  fillSmsReminder,
  SMS_MAX_CHARS,
  SMS_REMINDER_VARIABLES,
  saveSmsReminderTemplateSchema,
  type TSaveSmsReminderTemplate,
} from '@repo/schemas';
import { Button } from '@repo/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@repo/ui/components/form';
import { Textarea } from '@repo/ui/components/textarea';
import { cn } from '@repo/ui/lib/utils';
import { FlaskConical, Loader2, MessageSquare, Save } from 'lucide-react';
import React from 'react';
import { useForm } from 'react-hook-form';
import type { SendSmsTest } from '../../application/mutations/useSendSmsTest.mutation';
import type { SmsReminderStage } from '../../domain/smsReminders.model';
import { ChangeError } from './ChangeError';

const VARIABLES = Object.keys(SMS_REMINDER_VARIABLES).join(', ');

export function SmsTemplateForm({
  stage,
  controls,
  channelEnabled,
  test,
  isSaved,
  error,
  onSubmit,
}: {
  stage: SmsReminderStage;
  /** The stage's own controls, in the same bar as the form's buttons. */
  controls: React.ReactNode;
  channelEnabled: boolean;
  /** Saba sends the saved template to its own test number, never to a customer. */
  test: SendSmsTest;
  isSaved: boolean;
  error: Error | null;
  /** Resolves with the message as it was saved, or `null` if it was not. */
  onSubmit: (message: string) => Promise<string | null>;
}): React.JSX.Element {
  const { message } = stage;
  const form = useForm<TSaveSmsReminderTemplate>({
    resolver: zodResolver(saveSmsReminderTemplateSchema),
    defaultValues: { message },
    mode: 'onChange',
  });
  const { isDirty, isValid, isSubmitting } = form.formState;
  const draft = form.watch('message');
  const preview = fillSmsReminder(draft);

  // Follows what others save in Saba, but never over a draft.
  const { reset } = form;
  React.useEffect(() => {
    if (!isDirty) reset({ message });
  }, [isDirty, message, reset]);

  async function save(values: TSaveSmsReminderTemplate): Promise<void> {
    const saved = await onSubmit(values.message);
    if (saved !== null) reset({ message: saved });
  }

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(save)}>
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="flex flex-col gap-3 border-b px-4 py-3 xl:flex-row xl:items-start xl:justify-between [.border-b]:pb-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-sm">
                <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                {stage.label}
              </CardTitle>
              <CardDescription className="mt-1 text-xs">
                {`Variables: ${VARIABLES} (total vencido, no solo la cuota de la etapa)`}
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
                Probar este SMS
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
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mensaje</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={5}
                      className="min-h-30 font-mono"
                      // The reset after saving would drop what was typed meanwhile.
                      readOnly={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <div className="flex flex-wrap gap-3 text-muted-foreground text-xs tabular-nums">
                    <span>{`Plantilla: ${draft.length} caracteres`}</span>
                    <span
                      className={cn(
                        preview.length > SMS_MAX_CHARS &&
                          'font-medium text-destructive'
                      )}
                    >
                      {`Vista previa: ${preview.length}/${SMS_MAX_CHARS}`}
                    </span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="rounded-md border bg-muted px-3 py-2">
              <p className="mb-1 font-medium text-muted-foreground text-xs">
                Vista previa
              </p>
              <p
                data-testid="sms-preview"
                className="whitespace-pre-wrap break-words text-sm"
              >
                {preview || '—'}
              </p>
            </div>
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
      </form>
    </Form>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  fillSmsReminder,
  SMS_MAX_CHARS,
  SMS_REMINDER_VARIABLES,
  saveSmsReminderTemplateSchema,
  type TSaveSmsReminderTemplate,
} from '@repo/schemas';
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
import { MessageSquare } from 'lucide-react';
import React from 'react';
import { useForm } from 'react-hook-form';
import type { SendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import type { SmsReminderStage } from '../../domain/smsReminders.model';
import { ReminderTemplateFrame } from './ReminderTemplateFrame';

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
  controls: React.ReactNode;
  channelEnabled: boolean;
  test: SendReminderTest;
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
      <form noValidate className="h-full" onSubmit={form.handleSubmit(save)}>
        <ReminderTemplateFrame
          title={stage.label}
          description={`Variables: ${VARIABLES} (total vencido, no solo la cuota de la etapa)`}
          icon={MessageSquare}
          controls={controls}
          testLabel="Probar este SMS"
          test={test}
          channelEnabled={channelEnabled}
          form={{ isDirty, isValid, isSubmitting }}
          isSaved={isSaved}
          error={error}
        >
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
        </ReminderTemplateFrame>
      </form>
    </Form>
  );
}

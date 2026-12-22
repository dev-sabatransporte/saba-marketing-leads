'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  fillPushReminder,
  PUSH_MESSAGE_MAX_CHARS,
  PUSH_REMINDER_VARIABLES,
  PUSH_TITLE_MAX_CHARS,
  savePushReminderTemplateSchema,
  type TSavePushReminderTemplate,
} from '@repo/schemas';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@repo/ui/components/form';
import { Input } from '@repo/ui/components/input';
import { Textarea } from '@repo/ui/components/textarea';
import { Bell } from 'lucide-react';
import React from 'react';
import { useForm } from 'react-hook-form';
import type { SendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import type {
  PushReminderStage,
  PushReminderTexts,
} from '../../domain/pushReminders.model';
import { FilledLength } from './FilledLength';
import { PushPreview } from './PushPreview';
import { ReminderTemplateFrame } from './ReminderTemplateFrame';

const VARIABLES = Object.keys(PUSH_REMINDER_VARIABLES)
  .join(', ')
  .replace('{nombre}', '{nombre} (primer nombre)');

export function PushTemplateForm({
  stage,
  controls,
  channelEnabled,
  test,
  isSaved,
  error,
  onSubmit,
}: {
  stage: PushReminderStage;
  controls: React.ReactNode;
  channelEnabled: boolean;
  test: SendReminderTest;
  isSaved: boolean;
  error: Error | null;
  /** Resolves with the texts as they were saved, or `null` if they were not. */
  onSubmit: (texts: PushReminderTexts) => Promise<PushReminderTexts | null>;
}): React.JSX.Element {
  const { title, message } = stage;
  const form = useForm<TSavePushReminderTemplate>({
    resolver: zodResolver(savePushReminderTemplateSchema),
    defaultValues: { title, message },
    mode: 'onChange',
  });
  const { isDirty, isValid, isSubmitting } = form.formState;
  const draft = form.watch();
  const filledTitle = fillPushReminder(draft.title);
  const filledMessage = fillPushReminder(draft.message);

  // Follows what others save in Saba, but never over a draft.
  const { reset } = form;
  React.useEffect(() => {
    if (!isDirty) reset({ title, message });
  }, [isDirty, title, message, reset]);

  async function save(values: TSavePushReminderTemplate): Promise<void> {
    const saved = await onSubmit(values);
    if (saved) reset({ title: saved.title, message: saved.message });
  }

  return (
    <Form {...form}>
      <form
        noValidate
        className="@container h-full"
        onSubmit={form.handleSubmit(save)}
      >
        {/* Side by side only when both fit, whatever the sidebar takes. */}
        <div className="grid h-full gap-4 @3xl:grid-cols-[minmax(0,1fr)_340px] @5xl:grid-cols-[minmax(0,1fr)_380px]">
          <ReminderTemplateFrame
            title={stage.label}
            description={`Variables: ${VARIABLES}. Al tocarla, la app abre los pagos pendientes de la solicitud.`}
            icon={Bell}
            controls={controls}
            controlsBelow
            testLabel="Probar en mi teléfono"
            test={test}
            channelEnabled={channelEnabled}
            form={{ isDirty, isValid, isSubmitting }}
            isSaved={isSaved}
            error={error}
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Título</FormLabel>
                  <FormControl>
                    {/* The reset after saving would drop what was typed meanwhile. */}
                    <Input readOnly={isSubmitting} {...field} />
                  </FormControl>
                  <FilledLength
                    length={filledTitle.length}
                    max={PUSH_TITLE_MAX_CHARS}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mensaje</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={5}
                      className="min-h-30"
                      readOnly={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FilledLength
                    length={filledMessage.length}
                    max={PUSH_MESSAGE_MAX_CHARS}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </ReminderTemplateFrame>
          <PushPreview
            sendTime={stage.sendTime}
            title={filledTitle}
            message={filledMessage}
          />
        </div>
      </form>
    </Form>
  );
}

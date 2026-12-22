'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  saveEmailReminderTemplateSchema,
  type TSaveEmailReminderTemplate,
} from '@repo/schemas';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@repo/ui/components/form';
import { Input } from '@repo/ui/components/input';
import { Textarea } from '@repo/ui/components/textarea';
import { Mail } from 'lucide-react';
import React from 'react';
import { useForm } from 'react-hook-form';
import type { SendReminderTest } from '../../application/mutations/useSendReminderTest.mutation';
import type {
  EmailReminderStage,
  EmailReminderTexts,
} from '../../domain/emailReminders.model';
import { ReminderTemplateFrame } from './ReminderTemplateFrame';

export function EmailTemplateForm({
  stage,
  controls,
  channelEnabled,
  test,
  isSaved,
  error,
  renderPreview,
  onSubmit,
}: {
  stage: EmailReminderStage;
  controls: React.ReactNode;
  channelEnabled: boolean;
  test: SendReminderTest;
  isSaved: boolean;
  error: Error | null;
  /** The email with the draft, saved or not; goes beside the texts. */
  renderPreview: (draft: EmailReminderTexts) => React.ReactNode;
  /** Resolves with the texts as they were saved, or `null` if they were not. */
  onSubmit: (texts: EmailReminderTexts) => Promise<EmailReminderTexts | null>;
}): React.JSX.Element {
  const { subject, intro } = stage;
  const form = useForm<TSaveEmailReminderTemplate>({
    resolver: zodResolver(saveEmailReminderTemplateSchema),
    defaultValues: { subject, intro },
    mode: 'onChange',
  });
  const { isDirty, isValid, isSubmitting } = form.formState;

  // Follows what others save in Saba, but never over a draft.
  const { reset } = form;
  React.useEffect(() => {
    if (!isDirty) reset({ subject, intro });
  }, [isDirty, subject, intro, reset]);

  async function save(values: TSaveEmailReminderTemplate): Promise<void> {
    const saved = await onSubmit(values);
    if (saved) reset({ subject: saved.subject, intro: saved.intro });
  }

  return (
    <Form {...form}>
      <form
        noValidate
        className="@container h-full"
        onSubmit={form.handleSubmit(save)}
      >
        {/* Side by side only when both fit, whatever the sidebar takes. */}
        <div className="grid h-full gap-4 @3xl:grid-cols-2">
          <ReminderTemplateFrame
            title={stage.label}
            description="El diseño del correo es fijo: aquí editas el asunto y la introducción."
            icon={Mail}
            controls={controls}
            testLabel="Probar este email"
            test={test}
            channelEnabled={channelEnabled}
            form={{ isDirty, isValid, isSubmitting }}
            isSaved={isSaved}
            error={error}
          >
            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Asunto</FormLabel>
                  <FormControl>
                    {/* The reset after saving would drop what was typed meanwhile. */}
                    <Input readOnly={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="intro"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Introducción</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={5}
                      className="min-h-30"
                      readOnly={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription className="text-xs">
                    Si la dejas vacía, sale el texto por defecto de Saba.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </ReminderTemplateFrame>
          {renderPreview(form.watch())}
        </div>
      </form>
    </Form>
  );
}

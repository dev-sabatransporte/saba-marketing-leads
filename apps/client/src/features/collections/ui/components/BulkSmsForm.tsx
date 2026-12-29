'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  countSmsSegments,
  SMS_MAX_CHARS,
  sanitizeSms,
  startBulkSmsSchema,
  type TStartBulkSms,
} from '@repo/schemas';
import { Button } from '@repo/ui/components/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@repo/ui/components/form';
import { Textarea } from '@repo/ui/components/textarea';
import { Send } from 'lucide-react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { FilledLength } from './FilledLength';

/** Submits the message as it will go out, without accents or symbols. */
export function BulkSmsForm({
  canSend,
  onSubmit,
}: {
  /** False without anyone to send it to. */
  canSend: boolean;
  onSubmit: (message: string) => void;
}): React.JSX.Element {
  const form = useForm<TStartBulkSms>({
    resolver: zodResolver(startBulkSmsSchema),
    defaultValues: { message: '' },
    mode: 'onChange',
  });
  const sanitized = sanitizeSms(form.watch('message'));
  const segments = countSmsSegments(sanitized);

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={form.handleSubmit(({ message }) => onSubmit(message))}
      >
        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Mensaje</FormLabel>
              <FormControl>
                <Textarea
                  rows={4}
                  className="min-h-25"
                  placeholder="Ej.: SABA: tenemos una novedad para ti. Más información en sabatransporte.com"
                  {...field}
                />
              </FormControl>
              <div className="flex flex-wrap gap-3 text-muted-foreground text-xs tabular-nums">
                <FilledLength length={sanitized.length} max={SMS_MAX_CHARS} />
                <span>
                  {segments === 1
                    ? '1 segmento SMS'
                    : `${segments} segmentos SMS`}
                </span>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="rounded-md border bg-muted px-3 py-2">
          <p className="mb-1 font-medium text-muted-foreground text-xs">
            Así lo recibirán
          </p>
          <p data-testid="bulk-sms-preview" className="break-words text-sm">
            {sanitized || '—'}
          </p>
        </div>
        <Button
          type="submit"
          className="self-end"
          disabled={!canSend || !form.formState.isValid}
        >
          <Send />
          Enviar SMS masivo
        </Button>
      </form>
    </Form>
  );
}

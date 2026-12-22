'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { reminderSendsFiltersSchema } from '@repo/schemas';
import { Button } from '@repo/ui/components/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@repo/ui/components/form';
import { Input } from '@repo/ui/components/input';
import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ClearFilters } from '@/shared/ui/components/ClearFilters';
import { FIELD_CONTROL } from '@/shared/ui/components/form/fieldClasses';
import {
  hasFilters,
  type ReminderSendsFilters,
} from '../../domain/reminderSends.model';

const formSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    status: z.enum(['', 'sent', 'failed']),
  })
  // An empty control is a filter not used.
  .transform(({ from, to, status }) => ({
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(status ? { status } : {}),
  }))
  .pipe(reminderSendsFiltersSchema);

const NO_FILTERS: z.input<typeof formSchema> = { from: '', to: '', status: '' };

const DAYS = [
  { name: 'from', label: 'Desde' },
  { name: 'to', label: 'Hasta' },
] as const;

export function ReminderSendsFiltersForm({
  applied,
  onApply,
}: {
  applied: ReminderSendsFilters;
  onApply: (filters: ReminderSendsFilters) => void;
}): React.JSX.Element {
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: NO_FILTERS,
  });

  function clear(): void {
    form.reset(NO_FILTERS);
    onApply({});
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label="Filtros del historial"
        className="mb-4 flex flex-wrap items-start gap-3"
        onSubmit={form.handleSubmit(onApply)}
      >
        {DAYS.map(({ name, label }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <Input type="date" className="w-40" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        <FormField
          control={form.control}
          name="status"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Estado</FormLabel>
              <FormControl>
                <select className={FIELD_CONTROL} {...field}>
                  <option value="">Todos</option>
                  <option value="sent">Enviado</option>
                  <option value="failed">Fallido</option>
                </select>
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex items-center gap-2 self-end">
          <Button type="submit" variant="outline">
            Filtrar
          </Button>
          <ClearFilters
            visible={hasFilters(applied) || form.formState.isDirty}
            onClick={clear}
          />
        </div>
      </form>
    </Form>
  );
}

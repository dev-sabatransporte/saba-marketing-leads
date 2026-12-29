'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { bulkSmsRecipientsFiltersSchema } from '@repo/schemas';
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
import type { BulkSmsRecipientsFilters } from '../../domain/bulkSms.model';

const formSchema = z
  .object({
    status: z.enum(['', 'sent', 'failed', 'skipped']),
    search: z.string().trim(),
  })
  // An empty control is a filter not used.
  .transform(({ status, search }) => ({
    ...(status ? { status } : {}),
    ...(search ? { search } : {}),
  }))
  .pipe(bulkSmsRecipientsFiltersSchema);

const NO_FILTERS: z.input<typeof formSchema> = { status: '', search: '' };

export function BulkSmsRecipientsFiltersForm({
  isFiltered,
  onApply,
}: {
  isFiltered: boolean;
  onApply: (filters: BulkSmsRecipientsFilters) => void;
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
        aria-label="Filtros de los destinatarios"
        className="mb-4 flex flex-wrap items-start gap-3"
        onSubmit={form.handleSubmit(onApply)}
      >
        <FormField
          control={form.control}
          name="search"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Buscar</FormLabel>
              <FormControl>
                <Input
                  className="w-60"
                  placeholder="Nombre o teléfono"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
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
                  <option value="skipped">Omitido</option>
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
            visible={isFiltered || form.formState.isDirty}
            onClick={clear}
          />
        </div>
      </form>
    </Form>
  );
}

import { REMINDER_SENDS_PAGE_SIZE } from '@repo/schemas';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/ui/components/table';
import { Inbox } from 'lucide-react';
import React from 'react';
import { EmptyState } from '@/shared/ui/components/EmptyState';
import { AlertBanner } from '@/shared/ui/components/form/AlertBanner';
import { TablePagination } from '@/shared/ui/components/TablePagination';

/** A list that Saba pages: its card, its notices and its pages. */
export function ReminderListCard({
  title,
  description,
  columns,
  pluralName,
  total,
  page,
  onPageChange,
  error,
  empty,
  filters,
  children,
}: {
  title: string;
  description?: string;
  columns: string[];
  /** Of the rows, for the pagination. */
  pluralName: string;
  /** `undefined` until it loads. */
  total: number | undefined;
  page: number;
  onPageChange: (page: number) => void;
  error: Error | null;
  empty: { title: string; description: string };
  /** Above the table, also when it is empty. */
  filters?: React.ReactNode;
  /** The rows of the page. */
  children: React.ReactNode;
}): React.JSX.Element {
  const pageCount = Math.max(
    1,
    Math.ceil((total ?? 0) / REMINDER_SENDS_PAGE_SIZE)
  );

  // The list can get shorter while someone is on its last page.
  React.useEffect(() => {
    if (total !== undefined && page > pageCount) onPageChange(pageCount);
  }, [total, page, pageCount, onPageChange]);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-col border-b px-4 py-3 [.border-b]:pb-3">
        <CardTitle className="text-sm">
          {total === undefined ? title : `${title} (${total})`}
        </CardTitle>
        {description && (
          <CardDescription className="text-xs">{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-4">
        {filters}
        {error && <AlertBanner message={error.message} />}
        {total === undefined && !error && (
          <p className="text-muted-foreground text-sm">Cargando…</p>
        )}
        {total === 0 && <EmptyState icon={Inbox} {...empty} />}
        {total !== undefined && total > 0 && (
          <>
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>{children}</TableBody>
            </Table>
            <TablePagination
              page={page}
              pageCount={pageCount}
              onChange={onPageChange}
              from={(page - 1) * REMINDER_SENDS_PAGE_SIZE + 1}
              until={Math.min(page * REMINDER_SENDS_PAGE_SIZE, total)}
              total={total}
              pluralName={pluralName}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** A row of a WhatsApp list: `id` comes back in the tap, `title` is what the customer sees. */
export interface ListRow {
  id: string;
  title: string;
  description?: string;
}

/** A WhatsApp list; with more than one section, each needs a title. */
export interface WhatsAppList {
  kind: 'list';
  body: string;
  button: string;
  sections: { title?: string; rows: ListRow[] }[];
}

// WhatsApp's limits for a list: past them it rejects the whole message.
const MAX_ROWS = 10;
export const MAX_ROW_TITLE = 24;
export const MAX_ROW_DESCRIPTION = 72;
const MAX_ID = 200;

// With more items than a list holds, the last row of each page opens the next.
const ITEMS_PER_PAGE = MAX_ROWS - 1;

/** Cut to `max` characters, with "…" when something was left out. */
export function cut(text: string, max: number): string {
  const characters = [...text];
  return characters.length > max
    ? `${characters.slice(0, max - 1).join('')}…`
    : text;
}

/** A row id within WhatsApp's limit. */
export function listRowId(id: string): string {
  return [...id].slice(0, MAX_ID).join('');
}

/**
 * The rows of page `requested` (from 1): up to 10 items fit in one list;
 * more go 9 a page, the last row opening the next page.
 */
export function pagedRows<T>(
  items: T[],
  requested: number,
  toRow: (item: T) => ListRow,
  moreRow: (nextPage: number, left: number) => ListRow
): ListRow[] {
  if (items.length <= MAX_ROWS) return items.map(toRow);
  const pages = Math.ceil(items.length / ITEMS_PER_PAGE);
  // A page of an old list may be gone if items left since: start over.
  const page = requested <= pages ? requested : 1;
  const start = (page - 1) * ITEMS_PER_PAGE;
  const shown = items.slice(start, start + ITEMS_PER_PAGE);
  const left = items.length - start - shown.length;
  const rows = shown.map(toRow);
  if (left > 0) rows.push(moreRow(page + 1, left));
  return rows;
}

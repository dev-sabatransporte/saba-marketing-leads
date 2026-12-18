import type { Store } from './instructions';

/** A WhatsApp list with the stores, one row each. */
export interface StoresList {
  kind: 'list';
  body: string;
  button: string;
  sections: { rows: { id: string; title: string; description?: string }[] }[];
}

/** Opens the list of stores. */
export const STORES_LIST_BUTTON = 'Ver sedes';
/** The last row of a page when more stores follow. */
export const MORE_STORES_TITLE = 'Ver más sedes';

// WhatsApp's limits for a list: past them it rejects the whole message.
const MAX_ROWS = 10;
const MAX_ROW_TITLE = 24;
const MAX_ROW_DESCRIPTION = 72;
const MAX_ID = 200;

// With more stores than a list holds, the last row of each page opens the next.
const STORES_PER_PAGE = MAX_ROWS - 1;

// The store's name, not a position: a tap on an old list finds the store as it is now.
const ROW_ID_PREFIX = 'store:';
const PAGE_ID = /^stores_page:([1-9]\d*)$/;

function cut(text: string, max: number): string {
  const characters = [...text];
  return characters.length > max
    ? `${characters.slice(0, max - 1).join('')}…`
    : text;
}

function rowId(store: Store): string {
  return [...`${ROW_ID_PREFIX}${store.name}`].slice(0, MAX_ID).join('');
}

function storeRow(
  store: Store
): StoresList['sections'][number]['rows'][number] {
  return {
    id: rowId(store),
    title: cut(store.name, MAX_ROW_TITLE),
    ...(store.address
      ? { description: cut(store.address, MAX_ROW_DESCRIPTION) }
      : {}),
  };
}

/** Up to 10 stores fit in one list; more go 9 a page plus "Ver más sedes". */
function storesOnPage(
  stores: Store[],
  requested: number
): { page: number; shown: Store[]; left: number } {
  if (stores.length <= MAX_ROWS) return { page: 1, shown: stores, left: 0 };
  const pages = Math.ceil(stores.length / STORES_PER_PAGE);
  // A page of an old list may be gone if stores closed since: start over.
  const page = requested <= pages ? requested : 1;
  const start = (page - 1) * STORES_PER_PAGE;
  const shown = stores.slice(start, start + STORES_PER_PAGE);
  return { page, shown, left: stores.length - start - shown.length };
}

/**
 * The stores as a WhatsApp list (`page` counts from 1), one row each with
 * its address below.
 */
export function storesList(
  body: string,
  stores: Store[],
  page = 1
): StoresList {
  const { page: current, shown, left } = storesOnPage(stores, page);
  const rows = shown.map(storeRow);
  if (left > 0) {
    rows.push({
      id: `stores_page:${current + 1}`,
      title: MORE_STORES_TITLE,
      description: left === 1 ? 'Queda 1 sede' : `Quedan ${left} sedes`,
    });
  }
  return {
    kind: 'list',
    body,
    button: STORES_LIST_BUTTON,
    sections: [{ rows }],
  };
}

/** When the list cannot go: the names written, so the customer can write one. */
export function storesListAsText(body: string, stores: Store[]): string {
  const names = stores.map(({ name }) => `• ${name}`).join('\n');
  return `${body}\n\n${names}\n\nEscríbeme el nombre de la sede que te interesa.`;
}

/** A row of the stores list the customer tapped. */
export type StoresPick =
  /** A store, as it is now; `null` if it is no longer among them. */
  | { kind: 'store'; store: Store | null }
  /** "Ver más sedes": the page it opens. */
  | { kind: 'page'; page: number };

/** What the customer tapped in a stores list; `null` when it is not such a tap. */
export function storesPick(
  message: { type: string; source: string; replyId?: string | null },
  stores: Store[]
): StoresPick | null {
  const { type, source, replyId } = message;
  if (type !== 'interactive' || source !== 'customer' || !replyId) return null;
  if (replyId.startsWith(ROW_ID_PREFIX)) {
    return {
      kind: 'store',
      store: stores.find((store) => rowId(store) === replyId) ?? null,
    };
  }
  const page = PAGE_ID.exec(replyId)?.[1];
  return page ? { kind: 'page', page: Number(page) } : null;
}

/**
 * What the customer needs to get there. What Saba lacks is said, never
 * guessed. The 📍 is the message's one emoji, as with the model's replies.
 */
export function storeDetail(store: Store): string {
  const lines = [
    store.name,
    `Dirección: ${store.address ?? 'todavía no tengo la dirección de esta sede.'}`,
    `Horario: ${store.publicHours ?? 'todavía no tengo el horario de esta sede.'}`,
  ];
  const detail = lines.join('\n');
  return store.mapUrl
    ? `${detail}\n\n📍 ${store.name}: ${store.mapUrl}`
    : detail;
}

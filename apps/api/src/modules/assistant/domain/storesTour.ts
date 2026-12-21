import type { Store } from './instructions';
import {
  cut,
  type ListRow,
  listRowId,
  MAX_ROW_DESCRIPTION,
  MAX_ROW_TITLE,
  pagedRows,
  type WhatsAppList,
} from './whatsappList';

/** A WhatsApp list with the stores, one row each. */
export type StoresList = WhatsAppList;

/** Opens the list of stores. */
export const STORES_LIST_BUTTON = 'Ver sedes';
/** The last row of a page when more stores follow. */
export const MORE_STORES_TITLE = 'Ver más sedes';

// The store's name, not a position: a tap on an old list finds the store as it is now.
const ROW_ID_PREFIX = 'store:';
const PAGE_ID = /^stores_page:([1-9]\d*)$/;

function rowId(store: Store): string {
  return listRowId(`${ROW_ID_PREFIX}${store.name}`);
}

function storeRow(store: Store): ListRow {
  return {
    id: rowId(store),
    title: cut(store.name, MAX_ROW_TITLE),
    ...(store.address
      ? { description: cut(store.address, MAX_ROW_DESCRIPTION) }
      : {}),
  };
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
  const rows = pagedRows(stores, page, storeRow, (next, left) => ({
    id: `stores_page:${next}`,
    title: MORE_STORES_TITLE,
    description: left === 1 ? 'Queda 1 sede' : `Quedan ${left} sedes`,
  }));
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

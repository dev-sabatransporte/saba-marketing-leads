import { type CatalogMoto, displacementCc } from './product';
import { foldText } from './text';
import {
  cut,
  type ListRow,
  listRowId,
  MAX_ROW_DESCRIPTION,
  MAX_ROW_TITLE,
  pagedRows,
  type WhatsAppList,
} from './whatsappList';

/** Opens the list of brands. */
export const BRANDS_LIST_BUTTON = 'Ver marcas';
/** Opens the list of a brand's motos. */
export const MOTOS_LIST_BUTTON = 'Ver motos';

// Names and ids, not positions: a tap on an old list finds the data as it is now.
const BRAND_ID_PREFIX = 'brand:';
const MOTO_ID_PREFIX = 'moto:';
const BRANDS_PAGE_ID = /^brands_page:([1-9]\d*)$/;
/** Opens the first page of brands, from any list or button. */
export const BRANDS_FIRST_PAGE_ID = 'brands_page:1';
/** A button that opens the brands, next to a text that offers them. */
export const SEE_BRANDS_BUTTON = {
  id: BRANDS_FIRST_PAGE_ID,
  title: BRANDS_LIST_BUTTON,
};
const MOTOS_PAGE_ID = /^motos_page:([1-9]\d*):(.+)$/;

const PRODUCT_PAGE = 'https://sabatransporte.com/product/';

/** "250 CC" from the number in the model ("SBR 250"); `null` when it has none. */
export function displacementOf(model: string | null): string | null {
  const cc = displacementCc(model);
  return cc === null ? null : `${cc} CC`;
}

/** What tells motos apart at a glance: displacement and first category, when Saba has them. */
function motoFacts(moto: CatalogMoto): string[] {
  return [displacementOf(moto.model), moto.categories[0] ?? null].filter(
    (fact): fact is string => !!fact
  );
}

/** "250 CC · Deportiva", or less when Saba lacks one of them. */
export function motoSummary(moto: CatalogMoto): string {
  return motoFacts(moto).join(' · ');
}

function brandRow(brand: string): ListRow {
  return {
    id: listRowId(`${BRAND_ID_PREFIX}${brand}`),
    title: cut(brand, MAX_ROW_TITLE),
  };
}

export function motoRow(moto: CatalogMoto): ListRow {
  const summary = motoSummary(moto);
  return {
    id: listRowId(`${MOTO_ID_PREFIX}${moto.id}`),
    title: cut(moto.name, MAX_ROW_TITLE),
    ...(summary ? { description: cut(summary, MAX_ROW_DESCRIPTION) } : {}),
  };
}

function left(count: number, one: string, many: string): string {
  return count === 1 ? `Queda 1 ${one}` : `Quedan ${count} ${many}`;
}

/** The brands with stock as a WhatsApp list (`page` counts from 1). */
export function brandsList(
  body: string,
  brands: string[],
  page = 1
): WhatsAppList {
  const rows = pagedRows(brands, page, brandRow, (next, count) => ({
    id: `brands_page:${next}`,
    title: 'Ver más marcas',
    description: left(count, 'marca', 'marcas'),
  }));
  return {
    kind: 'list',
    body,
    button: BRANDS_LIST_BUTTON,
    sections: [{ rows }],
  };
}

/**
 * The brand as `brands` spells it; `null` when the name is none of them.
 * Customers name brands in plural ("las Beras"), so a final "s" may go.
 */
export function matchBrand(name: string, brands: string[]): string | null {
  const wanted = foldText(name.trim());
  const singular = wanted.replace(/s$/, '');
  return (
    brands.find((brand) => [wanted, singular].includes(foldText(brand))) ?? null
  );
}

/** Its words name the brand, so it is no fixed text. */
export function motosListBody(brand: string): string {
  return `Motos ${brand} disponibles:`;
}

/** A brand's motos with stock as a WhatsApp list (`page` counts from 1). */
export function motosList(
  body: string,
  brand: string,
  motos: CatalogMoto[],
  page = 1
): WhatsAppList {
  const rows = pagedRows(motos, page, motoRow, (next, count) => ({
    id: listRowId(`motos_page:${next}:${brand}`),
    title: 'Ver más motos',
    description: left(count, 'moto', 'motos'),
  }));
  return {
    kind: 'list',
    body,
    button: MOTOS_LIST_BUTTON,
    sections: [{ rows }],
  };
}

/** When the list cannot go: the brands written, so the customer can write one. */
export function brandsListAsText(body: string, brands: string[]): string {
  const names = brands.map((brand) => `• ${brand}`).join('\n');
  return `${body}\n\n${names}\n\nEscríbeme la marca que te interesa.`;
}

/** When the list cannot go: the motos written, so the customer can write one. */
export function motosListAsText(body: string, motos: CatalogMoto[]): string {
  const names = motos
    .map((moto) => {
      const summary = motoSummary(moto);
      return summary ? `• ${moto.name} (${summary})` : `• ${moto.name}`;
    })
    .join('\n');
  return `${body}\n\n${names}\n\nEscríbeme el nombre de la moto que te interesa.`;
}

/** A row of a catalog list the customer tapped. */
export type CatalogPick =
  /** "Ver más marcas": the page of brands it opens. */
  | { kind: 'brands'; page: number }
  /** A brand, or "Ver más motos" of one: its motos on that page. */
  | { kind: 'brand'; brand: string; page: number }
  /** A moto, by its id in Saba. */
  | { kind: 'moto'; id: string };

/** What the customer tapped in a catalog list; `null` when it is not such a tap. */
export function catalogPick(message: {
  type: string;
  source: string;
  replyId?: string | null;
}): CatalogPick | null {
  const { type, source, replyId } = message;
  if (type !== 'interactive' || source !== 'customer' || !replyId) return null;
  const brand = replyId.startsWith(BRAND_ID_PREFIX)
    ? replyId.slice(BRAND_ID_PREFIX.length)
    : '';
  if (brand) return { kind: 'brand', brand, page: 1 };
  const id = replyId.startsWith(MOTO_ID_PREFIX)
    ? replyId.slice(MOTO_ID_PREFIX.length)
    : '';
  if (id) return { kind: 'moto', id };
  const brandsPage = BRANDS_PAGE_ID.exec(replyId)?.[1];
  if (brandsPage) return { kind: 'brands', page: Number(brandsPage) };
  const motosPage = MOTOS_PAGE_ID.exec(replyId);
  if (motosPage?.[1] && motosPage[2]) {
    return { kind: 'brand', brand: motosPage[2], page: Number(motosPage[1]) };
  }
  return null;
}

/** The moto's page on the website: photos, prices and financing. */
export function productUrl(id: string): string {
  return `${PRODUCT_PAGE}${encodeURIComponent(id)}`;
}

/** The ✅ is the message's one emoji, as with the model's replies. The link goes in its own paragraph. */
export function motoDetail(moto: CatalogMoto): string {
  const facts = motoFacts(moto);
  const name = facts.length ? `${moto.name} (${facts.join(', ')})` : moto.name;
  return `La ${name} está disponible ✅\n\nMira fotos, precios y financiamiento aquí: ${productUrl(moto.id)}`;
}

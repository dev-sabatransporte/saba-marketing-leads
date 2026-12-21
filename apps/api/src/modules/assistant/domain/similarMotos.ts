import {
  BRANDS_FIRST_PAGE_ID,
  motoRow,
  motosListAsText,
  SEE_BRANDS_BUTTON,
} from './catalogTour';
import type { FixedText } from './fixedTexts';
import { type CatalogMoto, displacementCc, type Product } from './product';
import { foldText } from './text';
import type { WhatsAppList } from './whatsappList';

/** The moto the customer wanted and Saba has no stock of. */
export interface WantedMoto {
  name: string;
  model: string | null;
  brand: string | null;
  categories: string[];
}

export const MAX_SIMILAR_MOTOS = 3;
/** Opens the list of similar motos. */
export const SIMILAR_LIST_BUTTON = 'Ver opciones';
/** "Hablar con asesor" offered next to similar motos: a stock handoff, not a plain request. */
export const OUT_OF_STOCK_ADVISOR_ID = 'out_of_stock_advisor';
const ADVISOR_TITLE = 'Hablar con asesor';

// A moto whose displacement Saba lacks goes after every one that has it.
const UNKNOWN_DISTANCE = Number.MAX_SAFE_INTEGER;

/** The same name, case, accents and surrounding spaces aside. */
export function sameText(a: string | null, b: string | null): boolean {
  return !!a && !!b && foldText(a).trim() === foldText(b).trim();
}

/**
 * Up to 3 motos of the wanted one's category (`inCategory`, newest first as
 * Saba gives them), the wanted one left out: closest displacement first, then
 * its brand, then the newest. Without a displacement to compare, only brand
 * and novelty.
 */
export function similarMotos(
  wanted: WantedMoto,
  inCategory: CatalogMoto[]
): CatalogMoto[] {
  const cc = displacementCc(wanted.model);
  const distance = (moto: CatalogMoto): number => {
    if (cc === null) return 0;
    const other = displacementCc(moto.model);
    return other === null ? UNKNOWN_DISTANCE : Math.abs(other - cc);
  };
  const otherBrand = (moto: CatalogMoto): number =>
    sameText(moto.brand, wanted.brand) ? 0 : 1;
  return inCategory
    .map((moto, newest) => ({ moto, newest }))
    .filter(({ moto }) => !sameText(moto.name, wanted.name))
    .sort(
      (a, b) =>
        distance(a.moto) - distance(b.moto) ||
        otherBrand(a.moto) - otherBrand(b.moto) ||
        a.newest - b.newest
    )
    .slice(0, MAX_SIMILAR_MOTOS)
    .map(({ moto }) => moto);
}

/** The product an exact name points at, as the model gives it; `null` if none. */
export function productNamed(
  name: string | null,
  products: Product[]
): Product | null {
  return products.find((product) => sameText(product.name, name)) ?? null;
}

const CUT_MARK = '…';

/**
 * What to search for a row title: a title cut to fit the list loses its
 * last, partial word, which no search would match.
 */
export function rowTitleQuery(title: string): string {
  if (!title.endsWith(CUT_MARK)) return title.trim();
  const words = title.slice(0, -CUT_MARK.length).trim().split(/\s+/);
  return words.slice(0, -1).join(' ');
}

/** The product a list row showed, by its title (maybe cut); `null` if none fits. */
export function productOfRow(
  title: string,
  products: Product[]
): Product | null {
  const shown = foldText(
    title.endsWith(CUT_MARK) ? title.slice(0, -CUT_MARK.length) : title
  ).trim();
  if (!shown) return null;
  return (
    products.find((product) =>
      foldText(product.name).trim().startsWith(shown)
    ) ?? null
  );
}

/** Up to 3 similar motos, then the way to every brand and, unless it is off, to a person. */
export function similarMotosList(
  body: string,
  motos: CatalogMoto[],
  advisorButton: boolean
): WhatsAppList {
  return {
    kind: 'list',
    body,
    button: SIMILAR_LIST_BUTTON,
    sections: [
      { title: 'Parecidas', rows: motos.map(motoRow) },
      {
        title: 'Otras opciones',
        rows: [
          { id: BRANDS_FIRST_PAGE_ID, title: 'Ver todas las marcas' },
          ...(advisorButton
            ? [{ id: OUT_OF_STOCK_ADVISOR_ID, title: ADVISOR_TITLE }]
            : []),
        ],
      },
    ],
  };
}

/** When the list cannot go: the similar motos written, so the customer can write one. */
export function similarMotosAsText(body: string, motos: CatalogMoto[]): string {
  return motosListAsText(body, motos);
}

/** The text without similar motos: it only mentions a person when the button is on. */
export function noSimilarMotosText(advisorButton: boolean): FixedText {
  return advisorButton ? 'no_similar_motos' : 'no_similar_motos_no_advisor';
}

/** Its buttons: every brand and, unless it is off, a person. */
export function noSimilarMotosButtons(
  advisorButton: boolean
): { id: string; title: string }[] {
  return [
    SEE_BRANDS_BUTTON,
    ...(advisorButton
      ? [{ id: OUT_OF_STOCK_ADVISOR_ID, title: ADVISOR_TITLE }]
      : []),
  ];
}

/** The customer tapped "Hablar con asesor" next to an out-of-stock moto. */
export function isOutOfStockAdvisorTap(message: {
  type: string;
  source: string;
  replyId?: string | null;
}): boolean {
  return (
    message.type === 'interactive' &&
    message.source === 'customer' &&
    message.replyId === OUT_OF_STOCK_ADVISOR_ID
  );
}

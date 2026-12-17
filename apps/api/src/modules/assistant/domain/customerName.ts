import { foldText } from './text';

// Lowercase and without accents, as `foldText` leaves a word. Extend them as
// new cases show up: in doubt, the introduction goes without a name.
const BUSINESS_WORDS = new Set([
  'repuestos',
  'repuesto',
  'moto',
  'motos',
  'tienda',
  'tiendas',
  'venta',
  'ventas',
  'store',
  'shop',
  'inversiones',
  'inversion',
  'taller',
  'ca',
  'compania',
  'comercial',
  'comercializadora',
  'distribuidora',
  'importadora',
  'servicios',
  'multiservicios',
  'grupo',
  'empresa',
  'boutique',
  'accesorios',
  'delivery',
  'oficial',
]);

const NICKNAMES_AND_TITLES = new Set([
  'mami',
  'papi',
  'mama',
  'papa',
  'amor',
  'bebe',
  'baby',
  'gordo',
  'gorda',
  'flaco',
  'flaca',
  'negro',
  'negra',
  'chino',
  'china',
  'nena',
  'nene',
  'princesa',
  'reina',
  'rey',
  'la',
  'el',
  'los',
  'las',
  'mi',
  'tu',
  'su',
  'sr',
  'sra',
  'srta',
  'senor',
  'senora',
  'don',
  'dona',
  'dr',
  'dra',
  'ing',
  'lic',
  'licda',
  'prof',
  'abg',
  'cliente',
  'usuario',
]);

const MIN_LETTERS = 2;
const MAX_LETTERS = 15;

function capitalized(word: string): string {
  const lower = word.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
}

/**
 * Words made only of letters: the dot after a lone letter is dropped so
 * "C.A." reads as "ca"; any other dot, sign or emoji splits words ("Sr.Juan").
 */
function wordsOf(text: string): string[] {
  return text
    .replace(/(?<!\p{L})(\p{L})\./gu, '$1')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function isFirstName(word: string): boolean {
  return (
    /^\p{L}+$/u.test(word) &&
    word.length >= MIN_LETTERS &&
    word.length <= MAX_LETTERS
  );
}

/**
 * The first name of a WhatsApp profile, only if it looks like a person's
 * name: no numbers, no business words, no nickname or title first.
 */
export function firstNameFromProfile(
  profileName: string | null
): string | null {
  const words = wordsOf(profileName ?? '');
  const [first] = words;
  if (!first) return null;
  if (words.some((word) => /\p{N}/u.test(word))) return null;
  const folded = words.map(foldText);
  if (folded.some((word) => BUSINESS_WORDS.has(word))) return null;
  if (NICKNAMES_AND_TITLES.has(foldText(first))) return null;
  return isFirstName(first) ? capitalized(first) : null;
}

/** The first name of a Saba customer: Saba keeps it as typed, often in capitals. */
export function firstNameFromSaba(fullName: string | null): string | null {
  const [first] = wordsOf(fullName ?? '');
  return first && isFirstName(first) ? capitalized(first) : null;
}

/** Where the customer's name may come from. */
export interface CustomerNameSources {
  /** The `fullName` of the Saba customer the chat is linked to; `null` if it is not. */
  sabaFullName: string | null;
  /** The name the customer set in their WhatsApp profile. */
  profileName: string | null;
}

/** The customer's name for the introduction: Saba's first, then WhatsApp's. */
export function customerFirstName({
  sabaFullName,
  profileName,
}: CustomerNameSources): string | null {
  return firstNameFromSaba(sabaFullName) ?? firstNameFromProfile(profileName);
}

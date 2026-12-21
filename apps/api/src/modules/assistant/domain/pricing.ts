import { productUrl } from './catalogTour';
import { type FixedTextChoice, wordingOf } from './fixedTexts';
import type { Product } from './product';
import { sameText } from './similarMotos';
import { type WelcomeButton, welcomeOptions } from './welcome';

/** The one moto a price question is about, with the id its page needs. */
export interface PricedMoto {
  name: string;
  id: string;
}

/**
 * The prices text when it is about one moto: the same variation as the one
 * without it (`pricing` in the fixed texts), with the moto's page instead
 * of the home page. Kept in step with those variations.
 */
export const PRICING_WITH_MOTO_VARIANTS: readonly ((
  moto: string,
  link: string
) => string)[] = [
  (moto, link) =>
    `Los precios y el financiamiento de la ${moto} los ves aquí: ${link}\nSi quieres verla en persona, te digo dónde están nuestras sedes.`,
  (moto, link) =>
    `Aquí tienes el precio y las opciones de financiamiento de la ${moto}: ${link}\n¿Quieres pasar a verla? Te cuento dónde quedan nuestras sedes.`,
];

/**
 * The product the model named, if exactly one with an id carries that exact
 * name: otherwise there is no telling which page to link.
 */
export function pricedMoto(
  name: string,
  products: Product[]
): PricedMoto | null {
  const ids = new Set<string>();
  let found: Product | null = null;
  for (const product of products) {
    if (!sameText(product.name, name)) continue;
    if (!product.id) return null;
    ids.add(product.id);
    found = product;
  }
  return found?.id && ids.size === 1
    ? { name: found.name, id: found.id }
    : null;
}

export function pricingText(
  choice: FixedTextChoice,
  moto: PricedMoto | null
): string {
  const withMoto = PRICING_WITH_MOTO_VARIANTS[choice.variant - 1];
  return moto && withMoto
    ? withMoto(moto.name, productUrl(moto.id))
    : wordingOf(choice);
}

// The welcome's own ids: a tap then works like one on the welcome.
export function pricingButtons(
  advisorButton: boolean
): readonly WelcomeButton[] {
  return welcomeOptions(advisorButton).filter(
    ({ id }) => id !== 'welcome_products'
  );
}

/** An active product as Saba's `/api/assistant/products` returns it: never an amount. */
export interface Product {
  /** Saba's product id, for its page; `null` when Saba sends none. */
  id: string | null;
  name: string;
  model: string | null;
  brand: string | null;
  categories: string[];
  inStock: boolean;
}

// A customer asks about one or two models; more searches means the model is lost.
export const MAX_PRODUCT_SEARCHES = 3;

export function tooManySearchesDetail(): string {
  return `el modelo pidió más de ${MAX_PRODUCT_SEARCHES} búsquedas`;
}

/** The number in a model ("SBR 250" → 250); `null` when it has none. */
export function displacementCc(model: string | null): number | null {
  const number = model ? /(?<!\d)(\d{2,4})(?!\d)/.exec(model)?.[1] : null;
  return number ? Number(number) : null;
}

/** A moto with stock as Saba's `/api/assistant/motos` returns it: never an amount. */
export interface CatalogMoto {
  /** Saba's product id: its page is `/product/<id>`. */
  id: string;
  name: string;
  model: string | null;
  brand: string | null;
  categories: string[];
}

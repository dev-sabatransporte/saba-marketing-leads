/** An active product as Saba's `/api/assistant/products` returns it: never an amount. */
export interface Product {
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

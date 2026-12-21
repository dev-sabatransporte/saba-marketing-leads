import type { CatalogMoto, Product } from '../../../domain/product';

/** Every method throws `CatalogUnavailableError` when Saba does not answer. */
export interface ProductCatalogPort {
  search(query: string): Promise<Product[]>;
  /** Brands with at least one moto in stock, alphabetically. */
  stockBrands(): Promise<string[]>;
  /** Motos in stock, newest first; of one brand (its whole name) when given. */
  stockMotos(filter: { brand?: string }): Promise<CatalogMoto[]>;
}

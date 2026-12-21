import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { StructuredLogger } from '../../../../infrastructure/logging/StructuredLogger';
import type { ProductCatalogPort } from '../../application/ports/out/ProductCatalogPort';
import { CatalogUnavailableError } from '../../domain/AssistantErrors';
import type { CatalogMoto, Product } from '../../domain/product';
import { ASSISTANT_TOKENS } from '../../tokens';
import type { AssistantConfig } from '../assistantConfig';
import {
  getFromSabaAssistant,
  SabaConfigError,
  SabaStatusError,
} from './sabaAssistantApi';

// Saba's `/api/assistant/products` contract. Only these fields are kept, so
// nothing else Saba might add ever reaches the model.
const responseSchema = z.object({
  ok: z.literal(true),
  products: z.array(
    z.object({
      // Only to link the product's page; without one the link is the home page.
      id: z.union([z.string(), z.number()]).nullish(),
      name: z.string(),
      model: z.string().nullable(),
      brand: z.string().nullable(),
      categories: z.array(z.string()),
      in_stock: z.boolean(),
    })
  ),
});

// `/api/assistant/brands`: brands with a moto in stock, alphabetically.
const brandsSchema = z.object({
  ok: z.literal(true),
  brands: z.array(z.object({ name: z.string() })),
});

// `/api/assistant/motos`: motos in stock, newest first. Only these fields are kept.
const motosSchema = z.object({
  ok: z.literal(true),
  motos: z.array(
    z.object({
      // A uuid today; a numeric id would still make a working link.
      id: z.union([z.string(), z.number()]).transform(String),
      name: z.string(),
      model: z.string().nullable(),
      brand: z.string().nullable(),
      categories: z.array(z.string()),
    })
  ),
});

type Logger = Pick<StructuredLogger, 'warn' | 'error'>;

/** The catalog on Saba's assistant endpoints. Not cached: Saba caches the stock. */
@Injectable()
export class HttpSabaAssistantProducts implements ProductCatalogPort {
  constructor(
    @Inject(ASSISTANT_TOKENS.Config)
    private readonly config: Pick<
      AssistantConfig,
      'sabaApiUrl' | 'sabaAssistantKey'
    >,
    @Inject(ASSISTANT_TOKENS.Logger) private readonly logger: Logger
  ) {}

  async search(query: string): Promise<Product[]> {
    try {
      const { products } = await getFromSabaAssistant(
        this.config,
        `/api/assistant/products?${new URLSearchParams({ search: query })}`,
        responseSchema
      );
      return products.map((p) => ({
        id: p.id == null ? null : String(p.id),
        name: p.name,
        model: p.model,
        brand: p.brand,
        categories: p.categories,
        inStock: p.in_stock,
      }));
    } catch (error: unknown) {
      // Saba found no words to search for (`missing_search`): nothing matches.
      if (error instanceof SabaStatusError && error.status === 400) return [];
      throw this.unavailable('productos', error);
    }
  }

  async stockBrands(): Promise<string[]> {
    try {
      const { brands } = await getFromSabaAssistant(
        this.config,
        '/api/assistant/brands',
        brandsSchema
      );
      return brands.map(({ name }) => name);
    } catch (error: unknown) {
      throw this.unavailable('marcas', error);
    }
  }

  async stockMotos({
    brand,
    category,
  }: {
    brand?: string;
    category?: string;
  }): Promise<CatalogMoto[]> {
    const params = new URLSearchParams({
      ...(brand ? { brand } : {}),
      ...(category ? { category } : {}),
    });
    const query = params.size ? `?${params}` : '';
    try {
      const { motos } = await getFromSabaAssistant(
        this.config,
        `/api/assistant/motos${query}`,
        motosSchema
      );
      return motos.map((m) => ({
        id: m.id,
        name: m.name,
        model: m.model,
        brand: m.brand,
        categories: m.categories,
      }));
    } catch (error: unknown) {
      throw this.unavailable('motos', error);
    }
  }

  /** Logs the failure and turns it into the error the port promises. */
  private unavailable(what: string, error: unknown): CatalogUnavailableError {
    const detail = error instanceof Error ? error.message : String(error);
    if (error instanceof SabaConfigError) {
      void this.logger.error(
        `${what} del asistente: ${detail}; revisar SABA_ASSISTANT_KEY (= ASSISTANT_SERVICE_KEY de Saba)`,
        undefined,
        'Assistant'
      );
      return new CatalogUnavailableError(true, detail);
    }
    void this.logger.warn(
      `${what} del asistente: Saba no respondió (${detail})`,
      'Assistant'
    );
    return new CatalogUnavailableError(false, detail);
  }
}

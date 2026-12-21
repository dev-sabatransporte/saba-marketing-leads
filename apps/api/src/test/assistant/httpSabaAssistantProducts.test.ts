import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogUnavailableError } from '../../modules/assistant/domain/AssistantErrors';
import { HttpSabaAssistantProducts } from '../../modules/assistant/infrastructure/external/HttpSabaAssistantProducts';

const CONFIG = {
  sabaApiUrl: 'http://saba.test',
  sabaAssistantKey: 'assistant-key',
};
const BERA = {
  id: 'p-1',
  name: 'Moto Bera SBR 150',
  model: 'SBR 150',
  brand: 'Bera',
  categories: ['Motos'],
  in_stock: true,
};

function reply(status: number, body: unknown = { ok: status < 400 }): Response {
  return new Response(JSON.stringify(body), { status });
}

function setup(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal('fetch', fetchMock);
  const logger = { warn: vi.fn(), error: vi.fn() };
  const products = new HttpSabaAssistantProducts(CONFIG, logger);
  return { products, fetchMock, logger };
}

describe('HttpSabaAssistantProducts', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('searches Saba with the assistant key and maps the products', async () => {
    const { products, fetchMock } = setup(
      reply(200, { ok: true, products: [BERA] })
    );

    expect(await products.search('moto bera')).toEqual([
      {
        id: 'p-1',
        name: 'Moto Bera SBR 150',
        model: 'SBR 150',
        brand: 'Bera',
        categories: ['Motos'],
        inStock: true,
      },
    ]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(String(url)).toBe(
      'http://saba.test/api/assistant/products?search=moto+bera'
    );
    expect(init.headers).toEqual({ 'X-Saba-Assistant-Key': 'assistant-key' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('keeps only the public fields even if Saba sends more', async () => {
    const { products } = setup(
      reply(200, {
        ok: true,
        products: [{ ...BERA, price: 1200, model: null }],
      })
    );

    expect(await products.search('bera')).toEqual([
      {
        id: 'p-1',
        name: 'Moto Bera SBR 150',
        model: null,
        brand: 'Bera',
        categories: ['Motos'],
        inStock: true,
      },
    ]);
  });

  it.each([
    ['a numeric id as text', 42, '42'],
    ['a missing id as none', undefined, null],
    ['a null id as none', null, null],
  ])('reads %s', async (_case, id, expected) => {
    const { products } = setup(
      reply(200, { ok: true, products: [{ ...BERA, id }] })
    );

    expect(await products.search('bera')).toMatchObject([{ id: expected }]);
  });

  it('treats a search Saba finds no words in as no results', async () => {
    const { products, logger } = setup(
      reply(400, { ok: false, code: 'missing_search' })
    );

    expect(await products.search('¿?')).toEqual([]);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it.each([
    ['too many requests', reply(429, { ok: false })],
    ['an outage', reply(503)],
    ['a timeout', new DOMException('timeout', 'TimeoutError')],
    ['an unexpected answer', reply(200, { ok: true, productos: [] })],
  ])('reports %s as Saba being unavailable', async (_case, response) => {
    const { products, logger } = setup(response);

    const error = await products.search('bera').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CatalogUnavailableError);
    expect(error).toMatchObject({ misconfigured: false });
    expect(logger.warn).toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('reports a rejected key as a configuration error', async () => {
    const { products, logger } = setup(
      reply(401, { ok: false, code: 'invalid_assistant_key' })
    );

    await expect(products.search('bera')).rejects.toMatchObject({
      misconfigured: true,
    });
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('SABA_ASSISTANT_KEY'),
      undefined,
      'Assistant'
    );
  });

  it('does not call Saba without configuration', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const products = new HttpSabaAssistantProducts(
      { sabaApiUrl: null, sabaAssistantKey: null },
      { warn: vi.fn(), error: vi.fn() }
    );

    await expect(products.search('bera')).rejects.toMatchObject({
      misconfigured: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe('catalog tour', () => {
    const SBR = {
      id: 'm-1',
      name: 'SBR 150',
      model: '150',
      brand: 'Bera',
      categories: ['Motos'],
      created_at: '2026-02-01',
    };

    it('lists the brands with stock, in the order Saba gives them', async () => {
      const { products, fetchMock } = setup(
        reply(200, { ok: true, brands: [{ name: 'Bera' }, { name: 'Empire' }] })
      );

      expect(await products.stockBrands()).toEqual(['Bera', 'Empire']);
      const [url, init] = fetchMock.mock.calls[0] as unknown as [
        URL,
        RequestInit,
      ];
      expect(String(url)).toBe('http://saba.test/api/assistant/brands');
      expect(init.headers).toEqual({
        'X-Saba-Assistant-Key': 'assistant-key',
      });
    });

    it('lists the motos with stock of a brand, keeping only the public fields', async () => {
      const { products, fetchMock } = setup(
        reply(200, { ok: true, motos: [{ ...SBR, price: 1200 }] })
      );

      expect(await products.stockMotos({ brand: 'Empire Keeway' })).toEqual([
        {
          id: 'm-1',
          name: 'SBR 150',
          model: '150',
          brand: 'Bera',
          categories: ['Motos'],
        },
      ]);
      const [url] = fetchMock.mock.calls[0] as unknown as [URL];
      expect(String(url)).toBe(
        'http://saba.test/api/assistant/motos?brand=Empire+Keeway'
      );
    });

    it('reads a numeric id as text', async () => {
      const { products } = setup(
        reply(200, { ok: true, motos: [{ ...SBR, id: 42 }] })
      );

      expect(await products.stockMotos({})).toMatchObject([{ id: '42' }]);
    });

    it('asks for every moto with stock without a brand', async () => {
      const { products, fetchMock } = setup(
        reply(200, { ok: true, motos: [] })
      );

      expect(await products.stockMotos({})).toEqual([]);
      const [url] = fetchMock.mock.calls[0] as unknown as [URL];
      expect(String(url)).toBe('http://saba.test/api/assistant/motos');
    });

    it('asks for the motos with stock of one category', async () => {
      const { products, fetchMock } = setup(
        reply(200, { ok: true, motos: [] })
      );

      await products.stockMotos({ category: 'Doble Propósito' });
      const [url] = fetchMock.mock.calls[0] as unknown as [URL];
      expect(String(url)).toBe(
        'http://saba.test/api/assistant/motos?category=Doble+Prop%C3%B3sito'
      );
    });

    it('asks for one brand and one category together', async () => {
      const { products, fetchMock } = setup(
        reply(200, { ok: true, motos: [] })
      );

      await products.stockMotos({ brand: 'Bera', category: 'Scooter' });
      const [url] = fetchMock.mock.calls[0] as unknown as [URL];
      expect(String(url)).toBe(
        'http://saba.test/api/assistant/motos?brand=Bera&category=Scooter'
      );
    });

    it.each([
      ['an outage', reply(503)],
      ['an unexpected answer', reply(200, { ok: true, marcas: [] })],
    ])('reports %s as Saba being unavailable', async (_case, response) => {
      const { products, logger } = setup(response);

      await expect(products.stockBrands()).rejects.toMatchObject({
        misconfigured: false,
      });
      expect(logger.warn).toHaveBeenCalled();
    });

    it('reports a rejected key as a configuration error', async () => {
      const { products, logger } = setup(reply(401, { ok: false }));

      const error = await products
        .stockMotos({ brand: 'Bera' })
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(CatalogUnavailableError);
      expect(error).toMatchObject({ misconfigured: true });
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('SABA_ASSISTANT_KEY'),
        undefined,
        'Assistant'
      );
    });
  });
});

import { describe, expect, it } from 'vitest';
import type {
  CatalogMoto,
  Product,
} from '../../modules/assistant/domain/product';
import {
  isOutOfStockAdvisorTap,
  noSimilarMotosButtons,
  noSimilarMotosText,
  OUT_OF_STOCK_ADVISOR_ID,
  productNamed,
  productOfRow,
  rowTitleQuery,
  SIMILAR_LIST_BUTTON,
  similarMotos,
  similarMotosAsText,
  similarMotosList,
  type WantedMoto,
} from '../../modules/assistant/domain/similarMotos';

const COBRA: WantedMoto = {
  name: 'Bera Cobra 200',
  model: 'Cobra 200',
  brand: 'Bera',
  categories: ['Deportivas'],
};

function moto(
  id: string,
  model: string | null,
  brand: string,
  name = `${brand} ${model ?? id}`
): CatalogMoto {
  return { id, name, model, brand, categories: ['Deportivas'] };
}

const ids = (motos: CatalogMoto[]) => motos.map(({ id }) => id);

describe('similarMotos', () => {
  it('puts the closest displacement first', () => {
    const inCategory = [
      moto('m-1', 'X 400', 'Vento'),
      moto('m-2', 'Y 120', 'Vento'),
      moto('m-3', 'Z 250', 'Vento'),
    ];
    expect(ids(similarMotos(COBRA, inCategory))).toEqual(['m-3', 'm-2', 'm-1']);
  });

  it('breaks a tie in displacement with the same brand, then the newest', () => {
    const inCategory = [
      moto('m-1', 'A 200', 'Vento'),
      moto('m-2', 'B 200', 'Vento'),
      moto('m-3', 'C 200', 'Bera'),
    ];
    expect(ids(similarMotos(COBRA, inCategory))).toEqual(['m-3', 'm-1', 'm-2']);
  });

  it('sends motos without a displacement after those that have one', () => {
    const inCategory = [
      moto('m-1', 'Horse', 'Bera'),
      moto('m-2', 'X 500', 'Vento'),
    ];
    expect(ids(similarMotos(COBRA, inCategory))).toEqual(['m-2', 'm-1']);
  });

  it('orders by brand and novelty when the wanted moto has no displacement', () => {
    const inCategory = [
      moto('m-1', 'X 200', 'Vento'),
      moto('m-2', 'Y 900', 'Bera'),
      moto('m-3', 'Z 210', 'Vento'),
    ];
    expect(ids(similarMotos({ ...COBRA, model: 'Cobra' }, inCategory))).toEqual(
      ['m-2', 'm-1', 'm-3']
    );
  });

  it('leaves out the wanted moto and keeps 3 at most', () => {
    const inCategory = [
      moto('m-0', 'Cobra 200', 'Bera', 'bera cobra 200'),
      moto('m-1', 'A 200', 'Vento'),
      moto('m-2', 'B 200', 'Vento'),
      moto('m-3', 'C 200', 'Vento'),
      moto('m-4', 'D 200', 'Vento'),
    ];
    expect(ids(similarMotos(COBRA, inCategory))).toEqual(['m-1', 'm-2', 'm-3']);
  });
});

const PRODUCTS: Product[] = [
  {
    id: 'p-1',
    name: 'Bera Cobra 200',
    model: 'Cobra 200',
    brand: 'Bera',
    categories: ['Deportivas'],
    inStock: false,
  },
  {
    id: 'p-2',
    name: 'Vento Crossmax 250 Pro Edición',
    model: 'Crossmax 250',
    brand: 'Vento',
    categories: ['Enduro'],
    inStock: false,
  },
];

describe('productNamed', () => {
  it('finds the product by its exact name, case and accents ignored', () => {
    expect(productNamed('BERA COBRA 200', PRODUCTS)?.model).toBe('Cobra 200');
  });

  it('finds nothing without a name or with another one', () => {
    expect(productNamed(null, PRODUCTS)).toBeNull();
    expect(productNamed('Bera Cobra', PRODUCTS)).toBeNull();
  });
});

describe('rowTitleQuery', () => {
  it('keeps a whole title', () => {
    expect(rowTitleQuery('Bera Cobra 200')).toBe('Bera Cobra 200');
  });

  it('drops the cut mark and the partial word of a cut title', () => {
    expect(rowTitleQuery('Vento Crossmax 250 Pro E…')).toBe(
      'Vento Crossmax 250 Pro'
    );
  });
});

describe('productOfRow', () => {
  it('finds the product a whole or cut row title showed', () => {
    expect(productOfRow('Bera Cobra 200', PRODUCTS)?.model).toBe('Cobra 200');
    expect(productOfRow('Vento Crossmax 250 Pro E…', PRODUCTS)?.model).toBe(
      'Crossmax 250'
    );
  });

  it('finds nothing for an empty or unknown title', () => {
    expect(productOfRow('…', PRODUCTS)).toBeNull();
    expect(productOfRow('Empire Horse', PRODUCTS)).toBeNull();
  });
});

describe('similarMotosList', () => {
  const similar = [moto('m-1', 'SBR 250', 'Bera')];

  it('lists the similar motos, every brand and a person', () => {
    expect(similarMotosList('Mira estas', similar, true)).toEqual({
      kind: 'list',
      body: 'Mira estas',
      button: SIMILAR_LIST_BUTTON,
      sections: [
        {
          title: 'Parecidas',
          rows: [
            {
              id: 'moto:m-1',
              title: 'Bera SBR 250',
              description: '250 CC · Deportivas',
            },
          ],
        },
        {
          title: 'Otras opciones',
          rows: [
            { id: 'brands_page:1', title: 'Ver todas las marcas' },
            { id: OUT_OF_STOCK_ADVISOR_ID, title: 'Hablar con asesor' },
          ],
        },
      ],
    });
  });

  it('leaves the person out with the advisor button off', () => {
    const [, others] = similarMotosList('x', similar, false).sections;
    expect(others?.rows.map(({ id }) => id)).toEqual(['brands_page:1']);
  });

  it('writes the similar motos when the list cannot go', () => {
    expect(similarMotosAsText('Mira estas', similar)).toBe(
      'Mira estas\n\n• Bera SBR 250 (250 CC · Deportivas)\n\nEscríbeme el nombre de la moto que te interesa.'
    );
  });
});

describe('without similar motos', () => {
  it('offers every brand and a person', () => {
    expect(noSimilarMotosText(true)).toBe('no_similar_motos');
    expect(noSimilarMotosButtons(true)).toEqual([
      { id: 'brands_page:1', title: 'Ver marcas' },
      { id: OUT_OF_STOCK_ADVISOR_ID, title: 'Hablar con asesor' },
    ]);
  });

  it('offers only every brand with the advisor button off', () => {
    expect(noSimilarMotosText(false)).toBe('no_similar_motos_no_advisor');
    expect(noSimilarMotosButtons(false)).toEqual([
      { id: 'brands_page:1', title: 'Ver marcas' },
    ]);
  });
});

describe('isOutOfStockAdvisorTap', () => {
  it('is only the customer tapping that option', () => {
    const tap = {
      type: 'interactive',
      source: 'customer',
      replyId: OUT_OF_STOCK_ADVISOR_ID,
    };
    expect(isOutOfStockAdvisorTap(tap)).toBe(true);
    expect(isOutOfStockAdvisorTap({ ...tap, replyId: 'welcome_advisor' })).toBe(
      false
    );
    expect(isOutOfStockAdvisorTap({ ...tap, type: 'text' })).toBe(false);
    expect(isOutOfStockAdvisorTap({ ...tap, source: 'assistant' })).toBe(false);
  });
});

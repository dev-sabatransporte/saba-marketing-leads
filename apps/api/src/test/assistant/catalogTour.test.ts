import { describe, expect, it } from 'vitest';
import {
  BRANDS_LIST_BUTTON,
  brandsList,
  brandsListAsText,
  catalogPick,
  displacementOf,
  MOTOS_LIST_BUTTON,
  matchBrand,
  motoDetail,
  motoSummary,
  motosList,
  motosListAsText,
  motosListBody,
  productUrl,
} from '../../modules/assistant/domain/catalogTour';
import type { CatalogMoto } from '../../modules/assistant/domain/product';

const SBR: CatalogMoto = {
  id: 'm-1',
  name: 'Bera SBR 250',
  model: 'SBR 250',
  brand: 'Bera',
  categories: ['Deportiva', 'Motos'],
};
const COBRA: CatalogMoto = {
  id: 'm-2',
  name: 'Bera Cobra',
  model: null,
  brand: 'Bera',
  categories: [],
};

function moto(i: number): CatalogMoto {
  return { ...COBRA, id: `m-${i}`, name: `Moto ${i}` };
}

const tap = (replyId: string) => ({
  type: 'interactive',
  source: 'customer',
  replyId,
});

describe('displacementOf', () => {
  it.each([
    ['SBR 250', '250 CC'],
    ['150', '150 CC'],
    ['TX200R', '200 CC'],
    ['Horse', null],
    [null, null],
  ])('reads %s as %s', (model, expected) => {
    expect(displacementOf(model)).toBe(expected);
  });
});

describe('motoSummary', () => {
  it('joins the displacement and the first category', () => {
    expect(motoSummary(SBR)).toBe('250 CC · Deportiva');
  });

  it('leaves out what Saba does not have', () => {
    expect(motoSummary({ ...SBR, model: null })).toBe('Deportiva');
    expect(motoSummary(COBRA)).toBe('');
  });
});

describe('brandsList', () => {
  it('lists every brand as a row, opened with "Ver marcas"', () => {
    expect(brandsList('Elige una marca', ['Bera', 'Empire'])).toEqual({
      kind: 'list',
      body: 'Elige una marca',
      button: BRANDS_LIST_BUTTON,
      sections: [
        {
          rows: [
            { id: 'brand:Bera', title: 'Bera' },
            { id: 'brand:Empire', title: 'Empire' },
          ],
        },
      ],
    });
  });

  it('pages through more brands than a list holds', () => {
    const brands = Array.from({ length: 11 }, (_, i) => `Marca ${i + 1}`);

    const first = brandsList('x', brands).sections[0]?.rows ?? [];
    const second = brandsList('x', brands, 2).sections[0]?.rows ?? [];

    expect(first).toHaveLength(10);
    expect(first.at(-1)).toEqual({
      id: 'brands_page:2',
      title: 'Ver más marcas',
      description: 'Quedan 2 marcas',
    });
    expect(second.map(({ id }) => id)).toEqual([
      'brand:Marca 10',
      'brand:Marca 11',
    ]);
  });
});

describe('motosList', () => {
  it('lists the motos of a brand with displacement and category, opened with "Ver motos"', () => {
    expect(motosList(motosListBody('Bera'), 'Bera', [SBR, COBRA])).toEqual({
      kind: 'list',
      body: 'Motos Bera disponibles:',
      button: MOTOS_LIST_BUTTON,
      sections: [
        {
          rows: [
            {
              id: 'moto:m-1',
              title: 'Bera SBR 250',
              description: '250 CC · Deportiva',
            },
            { id: 'moto:m-2', title: 'Bera Cobra' },
          ],
        },
      ],
    });
  });

  it('cuts a name past WhatsApp row limit', () => {
    const long = { ...SBR, name: 'Bera SBR 250 Edición Especial Full' };

    expect(
      motosList(motosListBody('Bera'), 'Bera', [long]).sections[0]?.rows[0]
        ?.title
    ).toBe('Bera SBR 250 Edición Es…');
  });

  it('pages through more motos with the brand in the page row', () => {
    const motos = Array.from({ length: 11 }, (_, i) => moto(i + 1));

    const rows =
      motosList(motosListBody('Bera'), 'Bera', motos).sections[0]?.rows ?? [];

    expect(rows.at(-1)).toEqual({
      id: 'motos_page:2:Bera',
      title: 'Ver más motos',
      description: 'Quedan 2 motos',
    });
    expect(
      motosList(motosListBody('Bera'), 'Bera', motos, 2).sections[0]?.rows.map(
        ({ id }) => id
      )
    ).toEqual(['moto:m-10', 'moto:m-11']);
  });
});

describe('lists as text', () => {
  it('writes the brands out when the list cannot go', () => {
    expect(brandsListAsText('Elige una marca', ['Bera', 'Empire'])).toBe(
      'Elige una marca\n\n• Bera\n• Empire\n\nEscríbeme la marca que te interesa.'
    );
  });

  it('writes the motos out with their summary', () => {
    expect(motosListAsText(motosListBody('Bera'), [SBR, COBRA])).toBe(
      'Motos Bera disponibles:\n\n• Bera SBR 250 (250 CC · Deportiva)\n• Bera Cobra\n\nEscríbeme el nombre de la moto que te interesa.'
    );
  });
});

describe('catalogPick', () => {
  it('reads each kind of row', () => {
    expect(catalogPick(tap('brand:Bera'))).toEqual({
      kind: 'brand',
      brand: 'Bera',
      page: 1,
    });
    expect(catalogPick(tap('brands_page:2'))).toEqual({
      kind: 'brands',
      page: 2,
    });
    expect(catalogPick(tap('motos_page:3:Empire Keeway'))).toEqual({
      kind: 'brand',
      brand: 'Empire Keeway',
      page: 3,
    });
    expect(catalogPick(tap('moto:m-1'))).toEqual({ kind: 'moto', id: 'm-1' });
  });

  it('ignores what is not a tap on a catalog list', () => {
    expect(catalogPick(tap('store:Catia'))).toBeNull();
    expect(catalogPick(tap('brand:'))).toBeNull();
    expect(catalogPick(tap('brands_page:0'))).toBeNull();
    expect(
      catalogPick({ type: 'text', source: 'customer', replyId: 'moto:m-1' })
    ).toBeNull();
    expect(
      catalogPick({ type: 'interactive', source: 'assistant', replyId: 'x' })
    ).toBeNull();
  });
});

describe('motoDetail', () => {
  it('says it is available with its displacement, category and page', () => {
    expect(motoDetail(SBR)).toBe(
      'La Bera SBR 250 (250 CC, Deportiva) está disponible ✅\n\nMira fotos, precios y financiamiento aquí: https://sabatransporte.com/product/m-1'
    );
  });

  it('leaves out the parentheses when Saba has neither', () => {
    expect(motoDetail(COBRA)).toBe(
      'La Bera Cobra está disponible ✅\n\nMira fotos, precios y financiamiento aquí: https://sabatransporte.com/product/m-2'
    );
  });

  it('escapes the id in the link', () => {
    expect(productUrl('a b/c')).toBe(
      'https://sabatransporte.com/product/a%20b%2Fc'
    );
  });
});

describe('matchBrand', () => {
  const BRANDS = ['Bera', 'Empire', 'Vento'];

  it('finds the brand without case or accents', () => {
    expect(matchBrand('BÉRA', BRANDS)).toBe('Bera');
    expect(matchBrand(' vento ', BRANDS)).toBe('Vento');
  });

  it('finds a brand named in plural', () => {
    expect(matchBrand('Beras', BRANDS)).toBe('Bera');
    expect(matchBrand('las Bera', BRANDS)).toBeNull();
  });

  it('is null for a brand that is not in the list', () => {
    expect(matchBrand('Yamaha', BRANDS)).toBeNull();
    expect(matchBrand('Ber', BRANDS)).toBeNull();
  });
});

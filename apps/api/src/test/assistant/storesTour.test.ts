import { describe, expect, it } from 'vitest';
import type { Store } from '../../modules/assistant/domain/instructions';
import {
  MORE_STORES_TITLE,
  STORES_LIST_BUTTON,
  storeDetail,
  storesList,
  storesListAsText,
  storesPick,
} from '../../modules/assistant/domain/storesTour';

const CATIA: Store = {
  name: 'Catia',
  address: 'Av. Sucre',
  mapUrl: 'https://maps.app.goo.gl/x',
  publicHours: 'Lunes a viernes 8:00 a. m. a 5:00 p. m.',
};
const CATIA_LA_MAR: Store = {
  name: 'Catia La Mar',
  address: 'Calle 1',
  mapUrl: null,
  publicHours: null,
};

function store(name: string): Store {
  return { name, address: null, mapUrl: null, publicHours: null };
}

describe('storesList', () => {
  it('lists every store as a row, opened with "Ver sedes"', () => {
    const list = storesList('Elige una sede', [CATIA, CATIA_LA_MAR]);

    expect(list).toEqual({
      kind: 'list',
      body: 'Elige una sede',
      button: STORES_LIST_BUTTON,
      sections: [
        {
          rows: [
            { id: 'store:Catia', title: 'Catia', description: 'Av. Sucre' },
            {
              id: 'store:Catia La Mar',
              title: 'Catia La Mar',
              description: 'Calle 1',
            },
          ],
        },
      ],
    });
    expect(STORES_LIST_BUTTON).toBe('Ver sedes');
  });

  it("cuts what does not fit in a row, keeping the store's whole name in its id", () => {
    const long = {
      ...store('Sede Principal de La Guaira Centro'),
      address: 'x'.repeat(100),
    };

    const row = storesList('Elige', [long])?.sections[0]?.rows[0];

    expect([...(row?.title ?? '')]).toHaveLength(24);
    expect(row?.title.endsWith('…')).toBe(true);
    expect([...(row?.description ?? '')]).toHaveLength(72);
    expect(row?.id).toBe('store:Sede Principal de La Guaira Centro');
  });

  it('goes without a description when the store has no address', () => {
    const row = storesList('Elige', [store('Valencia')])?.sections[0]?.rows[0];

    expect(row).toEqual({ id: 'store:Valencia', title: 'Valencia' });
  });

  describe('with more stores than a WhatsApp list holds', () => {
    const stores = Array.from({ length: 20 }, (_, i) => store(`Sede ${i + 1}`));
    const rowsOf = (page?: number) =>
      storesList('Elige', stores, page).sections[0]?.rows ?? [];

    it('shows up to 10 stores in a single list', () => {
      const rows =
        storesList('Elige', stores.slice(0, 10)).sections[0]?.rows ?? [];

      expect(rows.map(({ id }) => id)).toEqual(
        stores.slice(0, 10).map(({ name }) => `store:${name}`)
      );
    });

    it('shows 9 stores a page and a last row that opens the next one', () => {
      const rows = rowsOf();

      expect(rows).toHaveLength(10);
      expect(rows[0]).toMatchObject({ id: 'store:Sede 1' });
      expect(rows[8]).toMatchObject({ id: 'store:Sede 9' });
      expect(rows[9]).toEqual({
        id: 'stores_page:2',
        title: 'Ver más sedes',
        description: 'Quedan 11 sedes',
      });
      expect(MORE_STORES_TITLE).toBe('Ver más sedes');
    });

    it('goes on from where the previous page ended', () => {
      expect(rowsOf(2)[0]).toMatchObject({ id: 'store:Sede 10' });
      expect(rowsOf(2)[9]).toMatchObject({ id: 'stores_page:3' });
    });

    it('ends without the row once every store was shown', () => {
      const rows = rowsOf(3);

      expect(rows.map(({ id }) => id)).toEqual([
        'store:Sede 19',
        'store:Sede 20',
      ]);
    });

    it('starts over when the page no longer exists', () => {
      expect(rowsOf(9)[0]).toMatchObject({ id: 'store:Sede 1' });
    });
  });
});

describe('storesListAsText', () => {
  it('names the stores one per line so the customer can write one', () => {
    expect(storesListAsText('Elige una sede', [CATIA, CATIA_LA_MAR])).toBe(
      'Elige una sede\n\n• Catia\n• Catia La Mar\n\nEscríbeme el nombre de la sede que te interesa.'
    );
  });
});

describe('storesPick', () => {
  const tap = (replyId: string) => ({
    type: 'interactive',
    source: 'customer' as const,
    replyId,
  });

  it('finds the store of the tapped row in the current stores', () => {
    const updated = { ...CATIA, publicHours: 'Todos los días' };

    expect(storesPick(tap('store:Catia'), [updated, CATIA_LA_MAR])).toEqual({
      kind: 'store',
      store: updated,
    });
  });

  it('says a row was tapped even if the store is gone', () => {
    expect(storesPick(tap('store:Maracay'), [CATIA])).toEqual({
      kind: 'store',
      store: null,
    });
  });

  it('reads the page the "Ver más sedes" row opens', () => {
    expect(storesPick(tap('stores_page:3'), [CATIA])).toEqual({
      kind: 'page',
      page: 3,
    });
  });

  it('is null for anything that is not a store row', () => {
    expect(storesPick(tap('welcome_stores'), [CATIA])).toBeNull();
    expect(storesPick(tap('stores_page:x'), [CATIA])).toBeNull();
    expect(
      storesPick({ type: 'text', source: 'customer', replyId: 'store:Catia' }, [
        CATIA,
      ])
    ).toBeNull();
  });
});

describe('storeDetail', () => {
  it('gives the name, address, hours and map link', () => {
    expect(storeDetail(CATIA)).toBe(
      'Catia\nDirección: Av. Sucre\nHorario: Lunes a viernes 8:00 a. m. a 5:00 p. m.\n\n📍 Catia: https://maps.app.goo.gl/x'
    );
  });

  it('says what is missing instead of making it up, and leaves out the map it lacks', () => {
    expect(storeDetail(store('Valencia'))).toBe(
      'Valencia\nDirección: todavía no tengo la dirección de esta sede.\nHorario: todavía no tengo el horario de esta sede.'
    );
  });
});

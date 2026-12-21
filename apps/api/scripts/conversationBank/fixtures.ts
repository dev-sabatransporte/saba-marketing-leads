import type { Store } from '../../src/modules/assistant/domain/instructions';
import type { Product } from '../../src/modules/assistant/domain/product';
import { foldText } from '../../src/modules/assistant/domain/text';

/**
 * Invented and fixed, so two runs only differ by the model. Not Saba's real
 * stores or catalog: a change there must not look like a regression here.
 */
export const BANK_STORES: Store[] = [
  {
    name: 'Sede Caracas',
    address: 'Av. Francisco de Miranda, Edificio Torre Uno, Chacao',
    mapUrl: 'https://maps.example.com/caracas',
    publicHours: 'Lunes a sábado de 8:00 a 17:00',
  },
  {
    name: 'Sede Valencia',
    address: 'Av. Cedeño con calle Páez, local 4',
    mapUrl: 'https://maps.example.com/valencia',
    publicHours: 'Lunes a viernes de 8:30 a 17:30, sábados de 9:00 a 13:00',
  },
  {
    name: 'Sede Maracay',
    address: 'Av. Las Delicias, Centro Comercial Delicias, nivel PB',
    mapUrl: 'https://maps.example.com/maracay',
    publicHours: 'Lunes a sábado de 8:00 a 16:00',
  },
  {
    name: 'Sede Barquisimeto',
    address: 'Av. Lara, frente a la plaza del Obelisco',
    mapUrl: 'https://maps.example.com/barquisimeto',
    publicHours: null,
  },
];

export const BANK_PRODUCTS: Product[] = [
  {
    id: 'bera-sbr-150',
    name: 'Bera SBR 150',
    model: 'SBR 150',
    brand: 'Bera',
    categories: ['Urbanas'],
    inStock: true,
  },
  {
    id: 'bera-cobra-200',
    name: 'Bera Cobra 200',
    model: 'Cobra 200',
    brand: 'Bera',
    categories: ['Deportivas'],
    inStock: false,
  },
  {
    id: 'empire-horse-150',
    name: 'Empire Horse 150',
    model: 'Horse 150',
    brand: 'Empire',
    categories: ['Urbanas'],
    inStock: true,
  },
  {
    id: 'empire-arsen-150',
    name: 'Empire Arsen 150',
    model: 'Arsen 150',
    brand: 'Empire',
    categories: ['Urbanas'],
    inStock: true,
  },
  {
    id: 'haojue-dk-150',
    name: 'Haojue DK 150',
    model: 'DK 150',
    brand: 'Haojue',
    categories: ['Urbanas'],
    inStock: true,
  },
  {
    id: 'vento-tornado-250',
    name: 'Vento Tornado 250',
    model: 'Tornado 250',
    brand: 'Vento',
    categories: ['Deportivas'],
    inStock: true,
  },
  {
    id: 'vento-crossmax-250',
    name: 'Vento Crossmax 250',
    model: 'Crossmax 250',
    brand: 'Vento',
    categories: ['Enduro'],
    inStock: false,
  },
];

// Words a customer adds that name no product.
const IGNORED = new Set(['moto', 'la', 'el', 'de', 'del', 'marca', 'modelo']);

function words(text: string): string[] {
  return foldText(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.replace(/(es|s)$/, '') || word);
}

/**
 * Like Saba's search: every word must appear in the name, model, brand or a
 * category, accents and plurals ignored. At most 10, never an amount.
 */
export function searchBankCatalog(query: string): Product[] {
  const wanted = words(query).filter((w) => !IGNORED.has(w));
  if (!wanted.length) return [];
  return BANK_PRODUCTS.filter((product) => {
    const haystack = new Set(
      words(
        [
          product.name,
          product.model ?? '',
          product.brand ?? '',
          ...product.categories,
        ].join(' ')
      )
    );
    return wanted.every((w) => haystack.has(w));
  }).slice(0, 10);
}

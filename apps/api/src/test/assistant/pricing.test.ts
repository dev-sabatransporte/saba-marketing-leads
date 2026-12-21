import { describe, expect, it } from 'vitest';
import { emojiCount } from '../../modules/assistant/domain/emoji';
import { variantsOf } from '../../modules/assistant/domain/fixedTexts';
import { mentionsAnAmount } from '../../modules/assistant/domain/handoff';
import {
  PRICING_WITH_MOTO_VARIANTS,
  pricedMoto,
  pricingButtons,
  pricingText,
} from '../../modules/assistant/domain/pricing';
import type { Product } from '../../modules/assistant/domain/product';

const SBR: Product = {
  id: 'p-1',
  name: 'Bera SBR 150',
  model: 'SBR 150',
  brand: 'Bera',
  categories: ['Urbanas'],
  inStock: true,
};
const COBRA: Product = { ...SBR, id: 'p-2', name: 'Bera Cobra 200' };
const SBR_LINK = 'https://sabatransporte.com/product/p-1';

describe('pricedMoto', () => {
  it('finds the one product with that exact name, case and accents aside', () => {
    expect(pricedMoto(' bera sbr 150 ', [COBRA, SBR])).toEqual({
      name: 'Bera SBR 150',
      id: 'p-1',
    });
  });

  it.each([
    ['a name not found', 'Bera SBR 200', [SBR, COBRA]],
    ['a product without id', 'Bera SBR 150', [{ ...SBR, id: null }]],
    [
      'two products with that name',
      'Bera SBR 150',
      [SBR, { ...SBR, id: 'p-9' }],
    ],
  ])('is none with %s', (_case, name, products) => {
    expect(pricedMoto(name, products)).toBeNull();
  });

  it('is the product once when a search returned it twice', () => {
    expect(pricedMoto('Bera SBR 150', [SBR, SBR])).toEqual({
      name: 'Bera SBR 150',
      id: 'p-1',
    });
  });
});

describe('pricingText', () => {
  it('has two variations, each with and without a moto', () => {
    expect(variantsOf('pricing')).toEqual([
      'Los precios y las opciones de financiamiento los ves en nuestra página: www.sabatransporte.com\nSi quieres ver las motos en persona, te digo dónde están nuestras sedes.',
      'En nuestra página tienes los precios y las opciones de financiamiento: www.sabatransporte.com\n¿Quieres pasar a verlas? Te cuento dónde quedan nuestras sedes.',
    ]);
    expect(PRICING_WITH_MOTO_VARIANTS).toHaveLength(
      variantsOf('pricing').length
    );
  });

  it('links the moto page with its name', () => {
    const moto = { name: 'Bera SBR 150', id: 'p-1' };

    expect(pricingText({ text: 'pricing', variant: 1 }, moto)).toBe(
      `Los precios y el financiamiento de la Bera SBR 150 los ves aquí: ${SBR_LINK}\nSi quieres verla en persona, te digo dónde están nuestras sedes.`
    );
    expect(pricingText({ text: 'pricing', variant: 2 }, moto)).toBe(
      `Aquí tienes el precio y las opciones de financiamiento de la Bera SBR 150: ${SBR_LINK}\n¿Quieres pasar a verla? Te cuento dónde quedan nuestras sedes.`
    );
  });

  it('without a moto is the variation that links the home page', () => {
    expect(pricingText({ text: 'pricing', variant: 2 }, null)).toBe(
      variantsOf('pricing')[1]
    );
  });

  // Only the model's words go through the amount check: a moto's name ("SBR
  // 150") next to "financiamiento" would trip it, and the code wrote it.
  it('carries no emoji, and without a moto no amount', () => {
    const moto = { name: 'Bera SBR 150', id: 'p-1' };
    for (const variant of [1, 2]) {
      const home = pricingText({ text: 'pricing', variant }, null);
      expect(mentionsAnAmount(home)).toBe(false);
      expect(emojiCount(home)).toBe(0);
      expect(emojiCount(pricingText({ text: 'pricing', variant }, moto))).toBe(
        0
      );
    }
  });
});

describe('pricingButtons', () => {
  it('offers the stores and a person', () => {
    expect(pricingButtons(true)).toEqual([
      { id: 'welcome_stores', title: 'Sedes y horarios' },
      { id: 'welcome_advisor', title: 'Hablar con asesor' },
    ]);
  });

  it('offers only the stores with the advisor button off', () => {
    expect(pricingButtons(false)).toEqual([
      { id: 'welcome_stores', title: 'Sedes y horarios' },
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  type InteractiveMessage,
  interactiveProblem,
  optionTitles,
} from '../../modules/whatsapp/domain/interactive';

const BUTTONS: InteractiveMessage = {
  kind: 'buttons',
  body: '¿En qué te puedo ayudar?',
  buttons: [
    { id: 'a', title: 'Productos' },
    { id: 'b', title: 'Sedes y horarios' },
    { id: 'c', title: 'Hablar con asesor' },
  ],
};

const LIST: InteractiveMessage = {
  kind: 'list',
  body: 'Elige una sede',
  button: 'Ver sedes',
  sections: [
    {
      title: 'Caracas',
      rows: [
        { id: 'catia', title: 'Catia', description: 'Av. Sucre' },
        { id: 'petare', title: 'Petare' },
      ],
    },
    { title: 'Valencia', rows: [{ id: 'valencia', title: 'Valencia' }] },
  ],
};

const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `r${i}`,
    title: `Fila ${i}`,
  }));

describe('interactiveProblem', () => {
  it('accepts buttons and lists within WhatsApp limits', () => {
    expect(interactiveProblem(BUTTONS)).toBeNull();
    expect(interactiveProblem(LIST)).toBeNull();
  });

  it.each<[string, InteractiveMessage]>([
    ['no buttons', { ...BUTTONS, kind: 'buttons', buttons: [] }],
    [
      'four buttons',
      {
        kind: 'buttons',
        body: 'x',
        buttons: [...rows(4)],
      },
    ],
    [
      'a button title over 20 characters',
      {
        kind: 'buttons',
        body: 'x',
        buttons: [{ id: 'a', title: 'Un título demasiado largo' }],
      },
    ],
    [
      'two buttons with the same id',
      {
        kind: 'buttons',
        body: 'x',
        buttons: [
          { id: 'a', title: 'Uno' },
          { id: 'a', title: 'Dos' },
        ],
      },
    ],
    ['an empty body', { ...BUTTONS, body: '  ' }],
    ['a body over 1024 characters', { ...BUTTONS, body: 'a'.repeat(1025) }],
    [
      'eleven rows',
      {
        kind: 'list',
        body: 'x',
        button: 'Ver',
        sections: [{ rows: rows(11) }],
      },
    ],
    [
      'a row title over 24 characters',
      {
        kind: 'list',
        body: 'x',
        button: 'Ver',
        sections: [{ rows: [{ id: 'a', title: 'a'.repeat(25) }] }],
      },
    ],
    [
      'an opening button over 20 characters',
      { ...LIST, kind: 'list', button: 'a'.repeat(21) } as InteractiveMessage,
    ],
    [
      'several sections, one without title',
      {
        kind: 'list',
        body: 'x',
        button: 'Ver',
        sections: [{ rows: rows(1) }, { title: 'B', rows: rows(1) }],
      },
    ],
  ])('rejects %s', (_, message) => {
    expect(interactiveProblem(message)).not.toBeNull();
  });
});

describe('optionTitles', () => {
  it('lists what the customer can tap, in order', () => {
    expect(optionTitles(BUTTONS)).toEqual([
      'Productos',
      'Sedes y horarios',
      'Hablar con asesor',
    ]);
    expect(optionTitles(LIST)).toEqual(['Catia', 'Petare', 'Valencia']);
  });
});

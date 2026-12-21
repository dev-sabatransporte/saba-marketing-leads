import { describe, expect, it } from 'vitest';
import {
  type ChatLine,
  toModelTurns,
  withinReplyWindow,
} from '../../modules/assistant/domain/conversation';
import {
  emojiCount,
  withOneEmoji,
  withoutEmoji,
} from '../../modules/assistant/domain/emoji';
import {
  GREETING_REPLY,
  greetingFor,
  introduction,
  PRICING_REPLY,
  withIntroduction,
} from '../../modules/assistant/domain/fixedReplies';
import {
  FIXED_TEXTS,
  pickVariant,
  variantsOf,
  wordingOf,
} from '../../modules/assistant/domain/fixedTexts';
import {
  handoffNoticeFor,
  isHandoffNotice,
  mentionsAnAmount,
} from '../../modules/assistant/domain/handoff';
import {
  buildInstructions,
  type Store,
} from '../../modules/assistant/domain/instructions';
import { withMapLinks } from '../../modules/assistant/domain/mapLinks';
import { addToBatch } from '../../modules/assistant/domain/pendingReply';
import {
  contactWindowStart,
  startOfVenezuelanDay,
} from '../../modules/assistant/domain/replyLimits';

let nextId = 0;
const line = (
  source: ChatLine['source'],
  body: string | null,
  type = 'text',
  status: string | null = null
): ChatLine => ({ id: `m${++nextId}`, source, type, body, status });

describe('buildInstructions', () => {
  const PLAIN = { simpleReplies: false };
  const SIMPLE = { simpleReplies: true };

  it('lists every store with its address and hours, never its map link', () => {
    const text = buildInstructions(
      [
        {
          name: 'Catia',
          address: 'Av. Sucre',
          mapUrl: 'https://maps.app.goo.gl/x',
          publicHours: 'Lunes a viernes 8:00 a. m. a 5:00 p. m.',
        },
      ],
      PLAIN
    );

    expect(text).toContain('Catia');
    expect(text).toContain('Av. Sucre');
    expect(text).toContain('Lunes a viernes 8:00 a. m. a 5:00 p. m.');
    expect(text).not.toContain('https://maps.app.goo.gl/x');
    expect(text).not.toContain('Mapa:');
  });

  it('tells the model to always name the store, so code can add its map link', () => {
    expect(buildInstructions(null, PLAIN)).toContain(
      'Menciona siempre la sede por su nombre'
    );
  });

  it('says plainly when a store has no hours, so the model does not invent them', () => {
    const text = buildInstructions(
      [
        {
          name: 'Iglesia',
          address: 'Calle 1',
          mapUrl: null,
          publicHours: null,
        },
      ],
      PLAIN
    );

    expect(text).toMatch(/Iglesia[\s\S]*Horario: no disponible/);
  });

  it('without stores it tells the model it has no store data', () => {
    expect(buildInstructions(null, PLAIN)).toContain(
      'No tienes datos de sedes'
    );
  });

  it('tells the model to hand over with transfer_to_human, not to improvise', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toContain('transfer_to_human');
    expect(text).toContain('data_not_found');
    expect(text).toContain('pricing');
    expect(text).toContain('customer_requested');
  });

  it('tells the model to search products and to answer only with what comes back', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toContain('search_products');
    expect(text).toContain('in_stock');
    expect(text).toContain('out_of_stock');
    expect(text).toMatch(/nunca[^\n]*de memoria/i);
  });

  it('tells the model it can search by category and that 10 results are never the whole catalog', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toMatch(/categoría, como "scooter"/);
    expect(text).toMatch(
      /nunca digas que lo que encontraste es la lista completa/
    );
  });

  it('sends a request for motos in general to show_catalog, not to a search', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toMatch(
      /motos en general[^\n]*"¿qué motos tienen\?"[^\n]*show_catalog/
    );
    expect(text).not.toMatch(/como "motos"/);
  });

  it('sends a product that is not a moto (helmets, parts, a car) to not_a_motorcycle, without a search', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toMatch(/no es una moto[^\n]*cascos[^\n]*not_a_motorcycle/);
  });

  it('sends a request naming only a brand to show_brand, and a model or category to a search', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toMatch(
      /solo una marca[^\n]*"más información de las Bera"[^\n]*show_brand/
    );
    expect(text).toMatch(/producto concreto \(un modelo o una categoría\)/);
  });

  it('hands over every question about price, down payment, instalments or credit', () => {
    const text = buildInstructions(null, PLAIN);
    for (const word of [
      'precio',
      'inicial',
      'cuotas',
      'financiamiento',
      'crédito',
    ]) {
      expect(text).toContain(word);
    }
  });

  it('tells the model to decide by the latest message, with tools for greetings and closings', () => {
    const text = buildInstructions(null, PLAIN);
    expect(text).toContain('último mensaje del cliente');
    expect(text).toContain('greeting_only');
    expect(text).toContain('closing');
  });

  it.each([PLAIN, SIMPLE])(
    'forbids greeting, introducing itself and the name, and never asks it to introduce itself (%o)',
    (setting) => {
      const text = buildInstructions(null, setting);
      expect(text).toMatch(/no saludes ni te presentes/i);
      expect(text).toContain('No uses el nombre del cliente');
      expect(text).not.toMatch(/presént/i);
      expect(text).not.toMatch(/con amabilidad/i);
    }
  );

  it.each([PLAIN, SIMPLE])(
    'allows a courtesy of up to 5 words only next to a question, without asking back (%o)',
    (setting) => {
      const text = buildInstructions(null, setting);
      expect(text).toMatch(/hasta 5 palabras/);
      expect(text).toMatch(/sin devolver la pregunta/);
      expect(text).not.toMatch(/no contestes la charla/i);
    }
  );

  it.each([PLAIN, SIMPLE])(
    'asks for "tú" and at most one emoji (%o)',
    (setting) => {
      const text = buildInstructions(null, setting);
      expect(text).toMatch(/tutea/i);
      expect(text).toMatch(/a lo sumo un emoji/i);
    }
  );

  it.each([PLAIN, SIMPLE])(
    'asks for one product or store per line with "• " when naming two or more (%o)',
    (setting) => {
      const text = buildInstructions(null, setting);
      expect(text).toContain(
        'Cuando nombres 2 o más productos o sedes, escribe una frase corta de entrada y después uno por línea, empezando cada línea con "• "'
      );
      expect(text).toContain(
        'Como mucho 5 líneas, cada una solo con el nombre y su categoría entre paréntesis'
      );
    }
  );

  it('adds the brevity rules only with simple replies on', () => {
    const simple = buildInstructions(null, SIMPLE);
    const plain = buildInstructions(null, PLAIN);

    for (const rule of [
      'Responde solo lo que te preguntaron, en 1 o 2 frases (una lista con "• " cuenta como una)',
      'Sin listas largas: si preguntan por las sedes en general, nómbralas una por línea con "• " y pregunta cuál le interesa',
      'No repitas datos que ya diste',
    ]) {
      expect(simple).toContain(rule);
      expect(plain).not.toContain(rule);
    }
  });

  it.each([PLAIN, SIMPLE])(
    'is the same text for the same stores and setting %o, so the prompt cache hits',
    (setting) => {
      const stores = [
        { name: 'Catia', address: null, mapUrl: null, publicHours: null },
      ];
      expect(buildInstructions(stores, setting)).toBe(
        buildInstructions(stores, setting)
      );
    }
  );
});

describe('toModelTurns', () => {
  it("leaves the introduction, and the customer's name in it, out of the assistant's turns", () => {
    const morning = new Date('2026-10-22T13:00:00Z');
    expect(
      toModelTurns([
        {
          id: 'a',
          source: 'customer',
          type: 'text',
          body: 'hola, ¿y Catia?',
          status: null,
        },
        {
          id: 'b',
          source: 'assistant',
          type: 'text',
          body: withIntroduction(
            'Catia queda en la Av. Sucre.',
            morning,
            'María'
          ),
          status: 'sent',
        },
        {
          id: 'c',
          source: 'assistant',
          type: 'interactive',
          body: withIntroduction('¿En qué te puedo ayudar?', morning),
          options: ['Productos'],
          status: 'sent',
        },
        {
          id: 'd',
          source: 'customer',
          type: 'text',
          body: '¿y Petare?',
          status: null,
        },
      ])
    ).toEqual([
      { role: 'user', content: 'hola, ¿y Catia?' },
      {
        role: 'assistant',
        content:
          'Catia queda en la Av. Sucre.\n¿En qué te puedo ayudar?\n(Opciones: Productos)',
      },
      { role: 'user', content: '¿y Petare?' },
    ]);
  });

  it('also leaves out the introduction of older chats, glued to the reply with a space', () => {
    expect(
      toModelTurns([
        line('customer', '¿y Catia?'),
        line(
          'assistant',
          'Buenos días, María, te responde el asistente virtual de Saba Transporte 🤖. Catia queda en la Av. Sucre.',
          'text',
          'sent'
        ),
        line('customer', '¿y Petare?'),
      ])
    ).toEqual([
      { role: 'user', content: '¿y Catia?' },
      { role: 'assistant', content: 'Catia queda en la Av. Sucre.' },
      { role: 'user', content: '¿y Petare?' },
    ]);
  });

  it('reads the welcome the assistant sent with its options, and a tap as its title', () => {
    const welcome: ChatLine = {
      ...line('assistant', '¿En qué te puedo ayudar?', 'interactive', 'sent'),
      options: ['Productos', 'Sedes y horarios'],
    };

    expect(
      toModelTurns([
        line('customer', 'hola'),
        welcome,
        {
          ...line('customer', 'Productos', 'interactive'),
          replyId: 'welcome_products',
        },
      ])
    ).toEqual([
      { role: 'user', content: 'hola' },
      {
        role: 'assistant',
        content:
          '¿En qué te puedo ayudar?\n(Opciones: Productos, Sedes y horarios)',
      },
      { role: 'user', content: 'Productos' },
    ]);
  });

  it('puts the batch last: a reply written before it arrived did not answer it', () => {
    const hola = line('customer', 'hola');
    const late = line('customer', '¿y Catia?');

    expect(
      toModelTurns(
        [hola, late, line('assistant', 'Hola, ¿en qué te ayudo?')],
        [late.id]
      )
    ).toEqual([
      { role: 'user', content: 'hola' },
      { role: 'assistant', content: 'Hola, ¿en qué te ayudo?' },
      { role: 'user', content: '¿y Catia?' },
    ]);
  });

  it('maps customer to user and assistant to assistant, joining consecutive lines', () => {
    expect(
      toModelTurns([
        line('customer', 'hola'),
        line('customer', '¿dónde queda Catia?'),
        line('assistant', 'Queda en la Av. Sucre'),
        line('customer', 'gracias'),
      ])
    ).toEqual([
      { role: 'user', content: 'hola\n¿dónde queda Catia?' },
      { role: 'assistant', content: 'Queda en la Av. Sucre' },
      { role: 'user', content: 'gracias' },
    ]);
  });

  it('leaves out panel messages, non-text messages and leading assistant lines', () => {
    expect(
      toModelTurns([
        line('assistant', 'mensaje viejo'),
        line('customer', null, 'image'),
        line('system', 'te atiende Ana'),
        line('customer', 'hola'),
      ])
    ).toEqual([{ role: 'user', content: 'hola' }]);
  });

  it('is empty when the last line is not the customer: nothing to answer', () => {
    expect(
      toModelTurns([line('customer', 'hola'), line('assistant', 'Hola')])
    ).toEqual([]);
  });
});

describe('toModelTurns with replies that did not go out', () => {
  it('leaves out a reply that failed to send', () => {
    expect(
      toModelTurns([
        line('customer', 'hola'),
        line('assistant', 'Hola, soy el asistente', 'text', 'failed'),
        line('customer', '¿siguen ahí?'),
      ])
    ).toEqual([{ role: 'user', content: 'hola\n¿siguen ahí?' }]);
  });
});

describe('toModelTurns after a handoff', () => {
  it('starts fresh after the last handoff notice: what came before was for a person', () => {
    expect(
      toModelTurns([
        line('customer', 'hola'),
        line('assistant', 'Hola, ¿en qué te ayudo?'),
        line('customer', 'Asesor'),
        line('assistant', variantsOf('handoff_notice')[1] ?? ''),
        line('customer', 'Hola'),
      ])
    ).toEqual([{ role: 'user', content: 'Hola' }]);
  });

  it('also starts fresh after a notice that went out with the introduction', () => {
    expect(
      toModelTurns([
        line('customer', 'asesor'),
        line(
          'assistant',
          withIntroduction(variantsOf('handoff_notice')[0] ?? '', new Date())
        ),
        line('customer', 'hola'),
      ])
    ).toEqual([{ role: 'user', content: 'hola' }]);
  });

  it('also starts fresh after an out-of-stock notice', () => {
    expect(
      toModelTurns([
        line('customer', '¿tienen la Bera SBR?'),
        line('assistant', variantsOf('out_of_stock_notice')[1] ?? ''),
        line('customer', 'gracias'),
      ])
    ).toEqual([{ role: 'user', content: 'gracias' }]);
  });
});

describe('handoffNoticeFor', () => {
  it('uses the out-of-stock notice when the model is out of stock', () => {
    expect(handoffNoticeFor('out_of_stock')).toBe('out_of_stock_notice');
  });

  it('is the plain notice for every other reason', () => {
    expect(handoffNoticeFor('pricing')).toBe('handoff_notice');
    expect(handoffNoticeFor('error')).toBe('handoff_notice');
  });
});

describe('isHandoffNotice', () => {
  const NOTICES = [
    ...variantsOf('handoff_notice'),
    ...variantsOf('out_of_stock_notice'),
  ];

  it.each(NOTICES)(
    'recognizes «%s», alone or after the introduction',
    (notice) => {
      expect(isHandoffNotice(notice)).toBe(true);
      expect(isHandoffNotice(withIntroduction(notice, new Date()))).toBe(true);
    }
  );

  it('still recognizes the notices sent before they had variations', () => {
    expect(
      isHandoffNotice(
        'Te paso con un asesor de Saba, en breve te escribe por aquí.'
      )
    ).toBe(true);
    expect(
      isHandoffNotice(
        'Ese modelo sí lo manejamos, pero ahora mismo no tenemos stock. Te paso con un asesor de Saba, en breve te escribe por aquí.'
      )
    ).toBe(true);
  });

  it('is not any other reply', () => {
    expect(isHandoffNotice(variantsOf('closing')[0] ?? '')).toBe(false);
    expect(isHandoffNotice(null)).toBe(false);
  });
});

describe('fixed text variations', () => {
  it('has three closings', () => {
    expect(variantsOf('closing')).toEqual([
      '¡Con gusto! Si necesitas algo más, escríbeme por aquí.',
      '¡A la orden! Aquí estoy si te surge otra duda.',
      'Me alegra haberte ayudado. Cuando quieras, me escribes por aquí 🙌',
    ]);
  });

  it('has two handoff notices and two out-of-stock notices', () => {
    expect(variantsOf('handoff_notice')).toEqual([
      'Te paso con un asesor de Saba. Te escribe por aquí apenas esté disponible. Mientras, puedes dejarle aquí los detalles de lo que buscas.',
      'Le paso tu consulta a un asesor de Saba, que te responde por este chat apenas esté disponible. Si quieres, adelántale aquí lo que necesitas.',
    ]);
    expect(variantsOf('out_of_stock_notice')).toEqual([
      'Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te paso con un asesor de Saba, que te escribe por aquí apenas esté disponible. Mientras, puedes dejarle aquí los detalles de lo que buscas.',
      'Por ahora no tenemos stock de ese modelo. Le paso tu consulta a un asesor de Saba, que te responde por este chat apenas esté disponible. Si quieres, adelántale aquí lo que necesitas.',
    ]);
  });

  it('never promises a time nor uses an emoji in a handoff notice', () => {
    for (const notice of [
      ...variantsOf('handoff_notice'),
      ...variantsOf('out_of_stock_notice'),
    ]) {
      expect(notice).not.toMatch(/en breve/i);
      expect(notice).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('gives every fixed text at least one variation', () => {
    for (const text of FIXED_TEXTS) {
      expect(variantsOf(text).length).toBeGreaterThan(0);
    }
  });

  it.each([0, 0.4, 0.99])(
    'never repeats the last variation (random %s)',
    (random) => {
      for (const last of [1, 2, 3]) {
        expect(pickVariant('closing', last, random).variant).not.toBe(last);
      }
    }
  );

  it('can pick any variation when the chat has not had one yet', () => {
    const picked = [0, 0.4, 0.99].map(
      (random) => pickVariant('closing', null, random).variant
    );
    expect(picked).toEqual([1, 2, 3]);
  });

  it('repeats a text that has a single variation', () => {
    expect(pickVariant('greeting', 1, 0.5)).toEqual({
      text: 'greeting',
      variant: 1,
    });
  });

  it('ignores a last variation that no longer exists', () => {
    expect(pickVariant('handoff_notice', 7, 0.99).variant).toBe(2);
  });

  it('words a choice with its variation', () => {
    expect(wordingOf({ text: 'closing', variant: 2 })).toBe(
      '¡A la orden! Aquí estoy si te surge otra duda.'
    );
  });
});

describe('mentionsAnAmount', () => {
  it.each([
    'Cuesta $1.200',
    'La inicial es de 300 USD',
    'Son US$ 80 al mes',
    'Bs. 4.500',
    'unos 200 dólares',
    'cuesta 1.000 bolívares',
    '50 €',
    'la inicial es de 300',
    '12 cuotas de 80',
    'el precio es 1.200',
    'financiamiento a 24 meses con 40 al mes',
    'pagas 80 mensuales',
  ])('catches "%s"', (text) => {
    expect(mentionsAnAmount(text)).toBe(true);
  });

  it.each([
    'Sí, tenemos la Bera SBR 150 en stock.',
    'La sede de Catia abre de 8:00 a. m. a 5:00 p. m.',
    'Manejamos la Empire Keeway 2026',
    'Tenemos la Bera SBR 150 y la Bera BR 200 en stock.',
    'La sede de Catia queda en la calle 5, local 12.',
  ])('lets "%s" through', (text) => {
    expect(mentionsAnAmount(text)).toBe(false);
  });
});

describe('withinReplyWindow', () => {
  const now = new Date('2026-10-21T15:00:00Z');

  it('is open for 24 h after the last customer message', () => {
    expect(withinReplyWindow(new Date('2026-10-20T15:00:01Z'), now)).toBe(true);
    expect(withinReplyWindow(new Date('2026-10-20T15:00:00Z'), now)).toBe(
      false
    );
    expect(withinReplyWindow(null, now)).toBe(false);
  });
});

describe('withMapLinks', () => {
  it("drops the reply's own emoji when it adds the 📍 line", () => {
    const store: Store = {
      name: 'Catia',
      address: null,
      mapUrl: 'https://x',
      publicHours: null,
    };
    expect(withMapLinks('¡Claro! 😊 Catia abre a las 8.', [store])).toBe(
      '¡Claro! Catia abre a las 8.\n\n📍 Catia: https://x'
    );
  });

  const store = (name: string, mapUrl: string | null): Store => ({
    name,
    address: null,
    mapUrl,
    publicHours: null,
  });
  const CATIA = store('Catia', 'https://maps.app.goo.gl/catia');
  const PETARE = store('Petare', 'https://maps.app.goo.gl/petare');
  const LOS_TEQUES = store('Los Teques', 'https://maps.app.goo.gl/teques');
  const MARACAY = store('Maracay', 'https://maps.app.goo.gl/maracay');
  const IGLESIA = store('Iglesia', null);

  it('adds the map line of the store the reply names', () => {
    expect(
      withMapLinks('La sede de Catia abre de 8:00 a 5:00.', [CATIA, PETARE])
    ).toBe(
      'La sede de Catia abre de 8:00 a 5:00.\n\n📍 Catia: https://maps.app.goo.gl/catia'
    );
  });

  it('finds the name without minding accents or case', () => {
    const merida = store('Mérida', 'https://maps.app.goo.gl/merida');

    expect(withMapLinks('En MERIDA abrimos a las 8.', [merida])).toContain(
      '📍 Mérida: https://maps.app.goo.gl/merida'
    );
    expect(withMapLinks('en catía abrimos a las 8.', [CATIA])).toContain(
      '📍 Catia: https://maps.app.goo.gl/catia'
    );
  });

  it('matches whole names only', () => {
    expect(withMapLinks('Catiana no es una sede.', [CATIA])).toBe(
      'Catiana no es una sede.'
    );
  });

  it('does not take a store whose name is inside a longer one the reply names', () => {
    const catiaLaMar = store('Catia La Mar', 'https://maps.app.goo.gl/lamar');

    expect(
      withMapLinks('Catia La Mar abre a las 8.', [CATIA, catiaLaMar])
    ).toBe(
      'Catia La Mar abre a las 8.\n\n📍 Catia La Mar: https://maps.app.goo.gl/lamar'
    );
    expect(
      withMapLinks('Catia y Catia La Mar abren a las 8.', [CATIA, catiaLaMar])
    ).toBe('Catia y Catia La Mar abren a las 8.');
  });

  it('leaves the reply alone when it names no store', () => {
    expect(withMapLinks('Sí, tenemos la Bera SBR 150.', [CATIA])).toBe(
      'Sí, tenemos la Bera SBR 150.'
    );
    expect(withMapLinks('Catia queda en la Av. Sucre.', null)).toBe(
      'Catia queda en la Av. Sucre.'
    );
  });

  it('adds the line once even when the reply names the store twice', () => {
    expect(
      withMapLinks('Catia abre a las 8 y Catia cierra a las 5.', [
        CATIA,
        PETARE,
      ])
    ).toBe(
      'Catia abre a las 8 y Catia cierra a las 5.\n\n📍 Catia: https://maps.app.goo.gl/catia'
    );
  });

  it.each([
    'Tenemos Catia y Petare, ¿cuál te interesa?',
    'Tenemos sedes en Catia, Petare, Los Teques y Maracay.',
    'Iglesia y Catia abren a las 8.',
  ])('adds none when the reply names more than one store: "%s"', (text) => {
    expect(
      withMapLinks(text, [CATIA, PETARE, LOS_TEQUES, MARACAY, IGLESIA])
    ).toBe(text);
  });

  it('adds no line for a store without a map', () => {
    expect(withMapLinks('Iglesia abre a las 8.', [IGLESIA, CATIA])).toBe(
      'Iglesia abre a las 8.'
    );
  });
});

describe('greetingFor', () => {
  // Venezuela is UTC-4 all year: 05:00 there is 09:00 UTC.
  it.each([
    ['2026-10-22T08:59:00Z', 'Buenas noches'],
    ['2026-10-22T09:00:00Z', 'Buenos días'],
    ['2026-10-22T15:59:00Z', 'Buenos días'],
    ['2026-10-22T16:00:00Z', 'Buenas tardes'],
    ['2026-10-22T22:59:00Z', 'Buenas tardes'],
    ['2026-10-22T23:00:00Z', 'Buenas noches'],
    ['2026-10-23T03:30:00Z', 'Buenas noches'],
  ])('at %s says "%s"', (at, greeting) => {
    expect(greetingFor(new Date(at))).toBe(greeting);
  });
});

describe('fixed replies', () => {
  const MORNING = new Date('2026-10-22T13:00:00Z');

  it('introduces the assistant as virtual, with the greeting of the hour', () => {
    expect(introduction(MORNING)).toBe(
      'Buenos días, te responde el asistente virtual de Saba Transporte 🤖.'
    );
  });

  it('greets the customer by name when there is one, only there', () => {
    expect(introduction(MORNING, 'María')).toBe(
      'Buenos días, María, te responde el asistente virtual de Saba Transporte 🤖.'
    );
    expect(introduction(MORNING, null)).toBe(introduction(MORNING));
    expect(
      withIntroduction('Catia queda en la Av. Sucre.', MORNING, 'Juan')
    ).toBe(
      'Buenos días, Juan, te responde el asistente virtual de Saba Transporte 🤖.\n\nCatia queda en la Av. Sucre.'
    );
  });

  it('puts the introduction before a reply, in its own paragraph', () => {
    expect(withIntroduction('Catia queda en la Av. Sucre.', MORNING)).toBe(
      'Buenos días, te responde el asistente virtual de Saba Transporte 🤖.\n\nCatia queda en la Av. Sucre.'
    );
  });

  it('drops the emoji of a fixed text that goes with the introduction', () => {
    expect(
      withoutEmoji(
        'Me alegra haberte ayudado. Cuando quieras, me escribes por aquí 🙌'
      )
    ).toBe('Me alegra haberte ayudado. Cuando quieras, me escribes por aquí');
    expect(withoutEmoji('Listo 👍🏽 ❤️')).toBe('Listo');
  });
});

describe('emoji', () => {
  it('counts each emoji once, skin tones and joiners included', () => {
    expect(emojiCount('Hola')).toBe(0);
    expect(emojiCount('Listo 👍🏽 ❤️')).toBe(2);
    expect(emojiCount('Familia 👨‍👩‍👧')).toBe(1);
  });

  it('keeps the lines of a text when it drops its emoji', () => {
    expect(
      withoutEmoji('Catia queda en la Av. Sucre 😊\n\n📍 Catia: https://x')
    ).toBe('Catia queda en la Av. Sucre\n\nCatia: https://x');
    expect(withoutEmoji('Tenemos:\n• Horse 150 🏍️\n• Arsen 150')).toBe(
      'Tenemos:\n• Horse 150\n• Arsen 150'
    );
  });

  it('keeps only the first emoji of a text', () => {
    expect(withOneEmoji('¡Claro! 😊 Sí la tenemos 🏍️ 🔥')).toBe(
      '¡Claro! 😊 Sí la tenemos'
    );
    expect(withOneEmoji('Sin emoji.')).toBe('Sin emoji.');
    expect(emojiCount(withOneEmoji('👋 hola 👍🏽\n📍 Catia'))).toBe(1);
  });

  it('has a fixed text for greetings and prices', () => {
    expect(variantsOf('greeting')).toEqual([GREETING_REPLY]);
    expect(GREETING_REPLY).toBe(
      'Puedo ayudarte con nuestros productos, nuestras sedes y sus horarios de atención. ¿Qué necesitas?'
    );
    expect(variantsOf('pricing')).toEqual([PRICING_REPLY]);
    expect(PRICING_REPLY).toBe(
      'Los precios y las opciones de financiamiento los puedes ver en nuestra página web: www.sabatransporte.com'
    );
  });

  it('the prices text never trips the amount check', () => {
    expect(mentionsAnAmount(PRICING_REPLY)).toBe(false);
  });
});

describe('reply limits', () => {
  it('counts the global limit per calendar day in Venezuela (UTC-4)', () => {
    // 03:59 UTC is still the previous day in Caracas.
    expect(startOfVenezuelanDay(new Date('2026-10-22T03:59:00Z'))).toEqual(
      new Date('2026-10-21T04:00:00Z')
    );
    expect(startOfVenezuelanDay(new Date('2026-10-22T04:00:00Z'))).toEqual(
      new Date('2026-10-22T04:00:00Z')
    );
    expect(startOfVenezuelanDay(new Date('2026-10-22T23:30:00Z'))).toEqual(
      new Date('2026-10-22T04:00:00Z')
    );
  });

  it('counts the per-contact limit over the last 24 h', () => {
    expect(contactWindowStart(new Date('2026-10-22T15:00:00Z'))).toEqual(
      new Date('2026-10-21T15:00:00Z')
    );
  });
});

describe('addToBatch', () => {
  const WAIT = { debounceSeconds: 8, maxWaitSeconds: 30 };
  const EMPTY = { messageIds: [], firstPendingAt: null, dueAt: null };
  const at = (seconds: number) =>
    new Date(Date.parse('2026-10-22T15:00:00Z') + seconds * 1000);

  it('starts a batch and answers it 8 s after the message', () => {
    expect(addToBatch(EMPTY, 'm1', at(0), WAIT)).toEqual({
      messageIds: ['m1'],
      firstPendingAt: at(0),
      dueAt: at(8),
    });
  });

  it('each new message restarts the wait', () => {
    const first = addToBatch(EMPTY, 'm1', at(0), WAIT);
    expect(addToBatch(first, 'm2', at(5), WAIT)).toEqual({
      messageIds: ['m1', 'm2'],
      firstPendingAt: at(0),
      dueAt: at(13),
    });
  });

  it('never waits more than 30 s after the first pending message', () => {
    let batch = addToBatch(EMPTY, 'm0', at(0), WAIT);
    for (const second of [7, 14, 21, 28]) {
      batch = addToBatch(batch, `m${second}`, at(second), WAIT);
    }
    expect(batch.dueAt).toEqual(at(30));
  });

  it('ignores a message it already has (Meta resends webhooks)', () => {
    const first = addToBatch(EMPTY, 'm1', at(0), WAIT);
    expect(addToBatch(first, 'm1', at(5), WAIT)).toBe(first);
  });
});

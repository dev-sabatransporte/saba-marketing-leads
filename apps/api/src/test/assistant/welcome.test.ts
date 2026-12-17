import { describe, expect, it } from 'vitest';
import { variantsOf } from '../../modules/assistant/domain/fixedTexts';
import {
  chosenWelcomeOption,
  isOnlyGreeting,
  WELCOME_OPTIONS,
  welcomeAsText,
  welcomeFallbackLine,
  welcomeOptions,
} from '../../modules/assistant/domain/welcome';

describe('isOnlyGreeting', () => {
  it.each([
    [['hola']],
    [['holaaa 👋']],
    [['Hola', 'info']],
    [['Hola, quiero más información']],
    [['Buenas tardes!!']],
    [['BUENOS DÍAS']],
    [['hey']],
    [['saludos']],
    [['información']],
    [['Más información']],
    [['me interesa']],
    [['ayuda']],
    [['?']],
    [['👋']],
    [['🙂']],
    [['hola buenas tardes']],
    [['Buenaaas noches 🙂']],
  ])('%o is only a greeting', (bodies) => {
    expect(isOnlyGreeting(bodies)).toBe(true);
  });

  it.each([
    [['hola, ¿dónde queda Catia?']],
    [['hola', '¿tienen la Bera SBR?']],
    [['¿cuánto cuesta?']],
    [['quiero una moto']],
    [['gracias']],
    [['😡']],
    [['holanda']],
    [['info 150']],
    [['hola 2']],
    [['150?']],
    [['$?']],
    [['😡👋']],
    [['info 150']],
    [['hola 2']],
    [['150?']],
    [['$?']],
    [['😡👋']],
    [[]],
    [['']],
  ])('%o is not', (bodies) => {
    expect(isOnlyGreeting(bodies)).toBe(false);
  });
});

describe('the welcome', () => {
  it('has three bodies that invite to tap or write', () => {
    expect(variantsOf('welcome')).toEqual([
      '¿En qué te puedo ayudar? Toca una opción o escríbeme tu pregunta.',
      'Cuéntame qué buscas: elige una opción o escríbeme lo que necesitas.',
      '¿Qué te gustaría saber? Puedes tocar una opción o escribirme directamente.',
    ]);
  });

  it('offers three buttons whose titles fit WhatsApp', () => {
    expect(WELCOME_OPTIONS.map(({ title }) => title)).toEqual([
      'Productos',
      'Sedes y horarios',
      'Hablar con asesor',
    ]);
    for (const { title } of WELCOME_OPTIONS) {
      expect(title.length).toBeLessThanOrEqual(20);
    }
  });

  it('as text, ends with the line that says what to write', () => {
    expect(welcomeFallbackLine(true)).toBe(
      'Escríbeme *Productos*, *Sedes y horarios* o *Hablar con asesor*'
    );
    expect(welcomeAsText('¿En qué te puedo ayudar?', true)).toBe(
      `¿En qué te puedo ayudar?\n\n${welcomeFallbackLine(true)}`
    );
  });

  it('offers all three buttons with the advisor button on', () => {
    expect(welcomeOptions(true)).toEqual(WELCOME_OPTIONS);
  });

  it('leaves "Hablar con asesor" out of the buttons and the line with it off', () => {
    expect(welcomeOptions(false).map(({ title }) => title)).toEqual([
      'Productos',
      'Sedes y horarios',
    ]);
    expect(welcomeFallbackLine(false)).toBe(
      'Escríbeme *Productos* o *Sedes y horarios*'
    );
    expect(welcomeAsText('¿En qué te puedo ayudar?', false)).toBe(
      '¿En qué te puedo ayudar?\n\nEscríbeme *Productos* o *Sedes y horarios*'
    );
  });
});

describe('chosenWelcomeOption', () => {
  const tap = (replyId: string, body: string) => ({
    type: 'interactive',
    body,
    replyId,
  });
  const text = (body: string) => ({ type: 'text', body, replyId: null });

  it('recognizes a tapped welcome button by its id', () => {
    expect(
      chosenWelcomeOption(tap('welcome_advisor', 'Hablar con asesor'))
    ).toBe('welcome_advisor');
    expect(chosenWelcomeOption(tap('welcome_products', 'Productos'))).toBe(
      'welcome_products'
    );
  });

  it.each(['Hablar con asesor', 'hablar con asesor', '  HABLAR CON ASESOR '])(
    'takes the exact title written (%o) as a tap',
    (body) => {
      expect(chosenWelcomeOption(text(body))).toBe('welcome_advisor');
    }
  );

  it('takes the title written without its accents as a tap', () => {
    expect(chosenWelcomeOption(text('sedes y horarios'))).toBe(
      'welcome_stores'
    );
  });

  it.each(['quiero hablar con un asesor', 'productos de Bera', 'asesor'])(
    'leaves anything else (%o) to the model',
    (body) => {
      expect(chosenWelcomeOption(text(body))).toBeNull();
    }
  );

  it('ignores a tap on an option that is not the welcome', () => {
    expect(chosenWelcomeOption(tap('brand_bera', 'Bera'))).toBeNull();
  });
});

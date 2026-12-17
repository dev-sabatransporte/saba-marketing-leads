import { describe, expect, it } from 'vitest';
import { variantsOf } from '../../modules/assistant/domain/fixedTexts';
import {
  isOnlyGreeting,
  WELCOME_FALLBACK_LINE,
  WELCOME_OPTIONS,
  welcomeAsText,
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
    expect(WELCOME_FALLBACK_LINE).toBe(
      'Escríbeme *Productos*, *Sedes y horarios* o *Hablar con asesor*'
    );
    expect(welcomeAsText('¿En qué te puedo ayudar?')).toBe(
      `¿En qué te puedo ayudar?\n\n${WELCOME_FALLBACK_LINE}`
    );
  });
});

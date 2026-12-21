import { ASSISTANT_FIXED_TEXTS } from '@repo/schemas';
import { GREETING_REPLY } from './fixedReplies';

/** Texts the code sends on its own; each has one or more variations. */
export const FIXED_TEXTS = ASSISTANT_FIXED_TEXTS;
export type FixedText = (typeof FIXED_TEXTS)[number];

/** Which variation of a fixed text went out; `variant` counts from 1. */
export interface FixedTextChoice {
  text: FixedText;
  variant: number;
}

// In code, not in "Ajustes": a wording change goes through review. Only
// append: a run stores the variation's position, and "¿Por qué?" shows it.
const VARIANTS: Record<FixedText, readonly [string, ...string[]]> = {
  // Replaced by the welcome; older runs still point at it.
  greeting: [GREETING_REPLY],
  closing: [
    '¡Con gusto! Si necesitas algo más, escríbeme por aquí.',
    '¡A la orden! Aquí estoy si te surge otra duda.',
    'Me alegra haberte ayudado. Cuando quieras, me escribes por aquí 🙌',
  ],
  // Without a moto, with "Sedes y horarios" and "Hablar con asesor". With
  // one, the same variation links its page (`PRICING_WITH_MOTO_VARIANTS`).
  pricing: [
    'Los precios y las opciones de financiamiento los ves en nuestra página: www.sabatransporte.com\nSi quieres ver las motos en persona, te digo dónde están nuestras sedes.',
    'En nuestra página tienes los precios y las opciones de financiamiento: www.sabatransporte.com\n¿Quieres pasar a verlas? Te cuento dónde quedan nuestras sedes.',
  ],
  // No promise of a time: a handoff may come at night or on a holiday.
  handoff_notice: [
    'Te paso con un asesor de Saba. Te escribe por aquí apenas esté disponible. Mientras, puedes dejarle aquí los detalles de lo que buscas.',
    'Le paso tu consulta a un asesor de Saba, que te responde por este chat apenas esté disponible. Si quieres, adelántale aquí lo que necesitas.',
  ],
  out_of_stock_notice: [
    'Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te paso con un asesor de Saba, que te escribe por aquí apenas esté disponible. Mientras, puedes dejarle aquí los detalles de lo que buscas.',
    'Por ahora no tenemos stock de ese modelo. Le paso tu consulta a un asesor de Saba, que te responde por este chat apenas esté disponible. Si quieres, adelántale aquí lo que necesitas.',
  ],
  // Goes out with the buttons "Productos", "Sedes y horarios" and, unless the
  // advisor button is off, "Hablar con asesor".
  welcome: [
    '¿En qué te puedo ayudar? Toca una opción o escríbeme tu pregunta.',
    'Cuéntame qué buscas: elige una opción o escríbeme lo que necesitas.',
    '¿Qué te gustaría saber? Puedes tocar una opción o escribirme directamente.',
  ],
  // Goes out with the list of stores ("Ver sedes"). Tours have no variations.
  stores_list: ['Elige una sede para ver su dirección y horario 👇'],
  // Goes out with the list of brands with stock ("Ver marcas").
  brands_list: [
    'Estas son las marcas que tenemos disponibles. Elige una para ver sus motos 👇',
  ],
  // Goes out with the list of similar motos with stock ("Ver opciones").
  similar_motos: [
    'Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te muestro otras parecidas que sí están disponibles.',
    'Por ahora no tenemos stock de ese modelo. Mira estas opciones parecidas que sí tenemos disponibles.',
  ],
  // Goes out with the buttons "Ver marcas" and "Hablar con asesor".
  no_similar_motos: [
    'Ese modelo sí lo manejamos, pero ahora no tenemos stock, ni de otras parecidas. Puedes ver lo que tenemos disponible o hablar con un asesor.',
  ],
  // The same with the advisor button off: only "Ver marcas".
  no_similar_motos_no_advisor: [
    'Ese modelo sí lo manejamos, pero ahora no tenemos stock, ni de otras parecidas. Puedes ver lo que tenemos disponible.',
  ],
  // The first moto not found in a chat, with "Ver marcas"; the second goes to a person.
  not_found_clarification: [
    'No encontré ese modelo. ¿Me dices la marca o el nombre exacto? También puedes ver las marcas que tenemos.',
  ],
  // A product that is not a moto (helmets, parts, a car), with "Ver marcas".
  not_a_motorcycle: [
    'Por ahora solo vendemos motos, así que ese producto no lo tenemos. Si te interesa, puedes ver las marcas de motos que tenemos disponibles.',
  ],
  // A store Saba does not have, with the list of stores ("Ver sedes").
  store_not_found: [
    'No tenemos sede ahí. Estas son nuestras sedes; elige una para ver su dirección y horario 👇',
  ],
};

export function variantsOf(text: FixedText): readonly string[] {
  return VARIANTS[text];
}

/**
 * A variation at random (`random` in [0, 1)), never `last`: the variation
 * this chat got of the same text since it (re)opened. With a single
 * variation there is nothing else to pick.
 */
export function pickVariant(
  text: FixedText,
  last: number | null,
  random: number
): FixedTextChoice {
  const all = VARIANTS[text].map((_, index) => index + 1);
  const others = all.filter((variant) => variant !== last);
  const pool = others.length ? others : all;
  const index = Math.min(Math.floor(random * pool.length), pool.length - 1);
  return { text, variant: pool[index] ?? 1 };
}

export function wordingOf({ text, variant }: FixedTextChoice): string {
  const variants = VARIANTS[text];
  return variants[variant - 1] ?? variants[0];
}

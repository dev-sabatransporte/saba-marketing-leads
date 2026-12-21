import { venezuelanHour } from './replyLimits';
import { escapeRegExp } from './text';

/** What the code answers on its own, without the model writing a word. */
export const FIXED_REPLIES = ['greeting', 'closing', 'pricing'] as const;
export type FixedReply = (typeof FIXED_REPLIES)[number];

export const GREETING_REPLY =
  'Puedo ayudarte con nuestros productos, nuestras sedes y sus horarios de atención. ¿Qué necesitas?';
export const PRICING_REPLY =
  'Los precios y las opciones de financiamiento los puedes ver en nuestra página web: www.sabatransporte.com';

const GREETINGS = ['Buenos días', 'Buenas tardes', 'Buenas noches'] as const;
const INTRODUCTION_TAIL =
  'te responde el asistente virtual de Saba Transporte 🤖.';

export function greetingFor(now: Date): string {
  const hour = venezuelanHour(now);
  if (hour >= 5 && hour < 12) return GREETINGS[0];
  if (hour >= 12 && hour < 19) return GREETINGS[1];
  return GREETINGS[2];
}

/**
 * Written by code so the customer always knows a bot is answering. The
 * customer's name goes only here: never in another message, never to the model.
 */
export function introduction(now: Date, name: string | null = null): string {
  const greeting = name ? `${greetingFor(now)}, ${name}` : greetingFor(now);
  return `${greeting}, ${INTRODUCTION_TAIL}`;
}

/** In its own paragraph: glued to the reply it reads as one block on the phone. */
export function withIntroduction(
  text: string,
  now: Date,
  name: string | null = null
): string {
  return `${introduction(now, name)}\n\n${text}`;
}

// Up to the 🤖 and the space or blank line after it (older chats have a space), with or without a name: what
// `withIntroduction` puts in front. Built from the same words, so a change
// to them cannot let the customer's name slip through to the model.
const INTRODUCTION = new RegExp(
  `^(?:${GREETINGS.map(escapeRegExp).join('|')})(?:, [^,\\n]{1,40})?, ${escapeRegExp(INTRODUCTION_TAIL)}\\s*`,
  'u'
);

/** The words without the introduction: the model never reads the customer's name. */
export function withoutIntroduction(text: string): string {
  return text.replace(INTRODUCTION, '');
}

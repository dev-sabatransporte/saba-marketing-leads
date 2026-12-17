import { foldText } from './text';

/** The welcome's buttons: WhatsApp shows `title` (≤ 20 characters). */
export const WELCOME_OPTIONS: readonly { id: string; title: string }[] = [
  { id: 'welcome_products', title: 'Productos' },
  { id: 'welcome_stores', title: 'Sedes y horarios' },
  { id: 'welcome_advisor', title: 'Hablar con asesor' },
];

/** Added when WhatsApp rejects the buttons, so the customer still knows what to write. */
export const WELCOME_FALLBACK_LINE =
  'Escríbeme *Productos*, *Sedes y horarios* o *Hablar con asesor*';

export function welcomeAsText(body: string): string {
  return `${body}\n\n${WELCOME_FALLBACK_LINE}`;
}

// What a customer writes when they only say hi or ask for help without a
// topic, Meta ads' default text included. Anything else goes to the model.
const GREETING_PHRASES = [
  'hola',
  'buenas',
  'buenos dias',
  'buenas tardes',
  'buenas noches',
  'hey',
  'saludos',
  'info',
  'informacion',
  'quiero informacion',
  'mas informacion',
  'quiero mas informacion',
  'me interesa',
  'ayuda',
];
// Alone, with no words: a wave, a smile or a bare question mark, maybe with
// other punctuation. Any other emoji or sign goes to the model.
const ONLY_SIGNS = /^(?:[\s?¿!¡.,👋🙂]|\u{FE0F})+$/u;
const GREETING_SIGN = /[👋🙂?]/u;

/** Lowercase, no accents, no repeated letters ("Holaaa" → "hola"), only words. */
function normalizedWords(text: string): string[] {
  return foldText(text)
    .replace(/(\p{L})\1+/gu, '$1')
    .replace(/[^\p{L}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

const PHRASES = GREETING_PHRASES.map(normalizedWords);

/** The words are one or more greeting phrases in a row ("hola buenas tardes"). */
function isGreetingPhrases(words: string[]): boolean {
  // fits[i]: the first i words split into phrases.
  const fits = [true, ...words.map(() => false)];
  for (let end = 1; end <= words.length; end++) {
    fits[end] = PHRASES.some(
      (phrase) =>
        phrase.length <= end &&
        fits[end - phrase.length] === true &&
        phrase.every((word, i) => words[end - phrase.length + i] === word)
    );
  }
  return fits[words.length] === true;
}

function isGreeting(body: string): boolean {
  // A number is a topic ("info 150", "la 200"): the model decides.
  if (/\p{N}/u.test(body)) return false;
  const words = normalizedWords(body);
  if (words.length) return isGreetingPhrases(words);
  return ONLY_SIGNS.test(body) && GREETING_SIGN.test(body);
}

/**
 * Every message of the batch is only a greeting or a request for help with
 * no topic: the code answers with the welcome, without asking the model.
 */
export function isOnlyGreeting(bodies: string[]): boolean {
  return bodies.length > 0 && bodies.every(isGreeting);
}

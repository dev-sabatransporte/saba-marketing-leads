import { ASSISTANT_HANDOFF_REASONS } from '@repo/schemas';
import { type FixedText, variantsOf } from './fixedTexts';

/** Why the assistant hands a chat to a person (stored with the chat and the run). */
export const HANDOFF_REASONS = ASSISTANT_HANDOFF_REASONS;
export type HandoffReason = (typeof HANDOFF_REASONS)[number];

export function isHandoffReason(value: string | null): value is HandoffReason {
  return HANDOFF_REASONS.some((reason) => reason === value);
}

/**
 * The ones the model may choose; the rest are decided by code. `pricing` is
 * no longer one: old rows keep it, but a price question gets a fixed text.
 */
export const MODEL_HANDOFF_REASONS = [
  'out_of_scope',
  'customer_requested',
  'data_not_found',
  'out_of_stock',
] as const satisfies readonly HandoffReason[];
export type ModelHandoffReason = (typeof MODEL_HANDOFF_REASONS)[number];

/**
 * What the customer reads when the chat goes to a person: a fixed text, not
 * the model's, so they never see a technical detail.
 */
export function handoffNoticeFor(reason: HandoffReason): FixedText {
  return reason === 'out_of_stock' ? 'out_of_stock_notice' : 'handoff_notice';
}

// Wordings no longer sent but still in the history of old chats. Rewording
// a notice means moving its old text here, or old chats stop being cut at it.
const OLD_NOTICES = [
  'Te paso con un asesor de Saba, en breve te escribe por aquí.',
  'Ese modelo sí lo manejamos, pero ahora mismo no tenemos stock. Te paso con un asesor de Saba, en breve te escribe por aquí.',
];
const NOTICES = [
  ...variantsOf('handoff_notice'),
  ...variantsOf('out_of_stock_notice'),
  ...OLD_NOTICES,
];

/** Any variation, also with the introduction in front (the first reply of a chat). */
export function isHandoffNotice(body: string | null): boolean {
  return !!body && NOTICES.some((notice) => body.endsWith(notice));
}

// A currency sign or name, or a number next to a payment word. Plain numbers
// stay allowed: model names ("SBR 150") and hours ("8:00") are full of them.
const CURRENCY =
  /\$|€|\bUSD\b|\bBs\.?\s?\d|\d\s?Bs\b|\bd[oó]lar(es)?\b|\bbol[ií]var(es)?\b|\beuros?\b/i;
const PAYMENT_WORD =
  '(precios?|inicial(es)?|cuotas?|financiamiento|financiad[oa]s?|mensual(es|idad)?|al mes|pagas?|abonos?)';
const PAYMENT_AMOUNT = new RegExp(
  `\\b${PAYMENT_WORD}\\b[^.\\n]{0,30}\\d|\\d[^.\\n]{0,15}\\b${PAYMENT_WORD}\\b`,
  'i'
);

/**
 * Saba never gives the assistant an amount, so any amount in a reply is made
 * up. Checked in code too: the instructions alone are not a guarantee.
 */
export function mentionsAnAmount(text: string): boolean {
  return CURRENCY.test(text) || PAYMENT_AMOUNT.test(text);
}

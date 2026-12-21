import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';

/** Why the assistant hands a chat to a person. */
export const ASSISTANT_HANDOFF_REASONS = [
  'out_of_scope',
  'customer_requested',
  'data_not_found',
  'non_text',
  'pricing',
  'out_of_stock',
  'limit_reached',
  'error',
] as const;
export const assistantHandoffReasonSchema = z.enum(ASSISTANT_HANDOFF_REASONS);
export type TAssistantHandoffReason = z.infer<
  typeof assistantHandoffReasonSchema
>;

/** A product search the assistant ran; `resultCount` is `null` if Saba did not answer. */
export const assistantToolCallSchema = z.object({
  tool: z.literal('search_products'),
  query: z.string(),
  resultCount: z.number().int().nullable(),
});

/** The texts the code writes on its own, each with its variations. */
export const ASSISTANT_FIXED_TEXTS = [
  // No longer sent: the welcome replaced it. Kept for older runs.
  'greeting',
  'closing',
  'pricing',
  'handoff_notice',
  'out_of_stock_notice',
  'welcome',
  'stores_list',
  'brands_list',
  'similar_motos',
  'no_similar_motos',
  'no_similar_motos_no_advisor',
  'not_found_clarification',
  'not_a_motorcycle',
  'store_not_found',
] as const;
export const assistantFixedTextSchema = z.enum(ASSISTANT_FIXED_TEXTS);
export type TAssistantFixedText = z.infer<typeof assistantFixedTextSchema>;

/** Who chose to send the welcome: the code's greetings list or the model. */
export const ASSISTANT_WELCOME_DECIDERS = ['list', 'model'] as const;
export const assistantWelcomeDeciderSchema = z.enum(ASSISTANT_WELCOME_DECIDERS);
export type TAssistantWelcomeDecider = z.infer<
  typeof assistantWelcomeDeciderSchema
>;

/** Which fixed text went out and which of its variations ("versión 2 de 3"). */
export const assistantFixedTextUsedSchema = z.object({
  text: assistantFixedTextSchema,
  variant: z.number().int().positive(),
  variantCount: z.number().int().positive(),
});

/**
 * The "¿por qué?" of a message the assistant sent: what it searched, how many
 * results came back and, if it handed over, why. Only what the turn recorded;
 * never the model's reasoning nor technical error details.
 */
export const assistantMessageExplanationSchema = z.object({
  outcome: z.enum(['answered', 'handoff']),
  /** Set only when `outcome` is `handoff`. */
  handoffReason: assistantHandoffReasonSchema.nullable(),
  toolCalls: z.array(assistantToolCallSchema),
  /** `null` when the model wrote the message (or the run predates it). */
  fixedText: assistantFixedTextUsedSchema.nullable(),
  /** For the welcome: whether the greetings list or the model chose it. */
  decidedBy: assistantWelcomeDeciderSchema.nullable(),
  /** WhatsApp rejected the buttons and the text went out without them. */
  fellBackToText: z.boolean(),
});
export type TAssistantMessageExplanation = z.infer<
  typeof assistantMessageExplanationSchema
>;

export const assistantMessageExplanationResponseSchema =
  buildSafeResponseSchema(assistantMessageExplanationSchema);
export type TAssistantMessageExplanationResponse = z.infer<
  typeof assistantMessageExplanationResponseSchema
>;

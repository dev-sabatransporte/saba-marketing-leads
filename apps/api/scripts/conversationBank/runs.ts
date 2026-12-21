import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { FIXED_REPLIES } from '../../src/modules/assistant/domain/fixedReplies';
import { MODEL_HANDOFF_REASONS } from '../../src/modules/assistant/domain/handoff';

/** Saved runs: `before.json` is the one taken with the instructions in production. */
export const RUNS_DIR = join(__dirname, 'runs');

export const BANK_RULES = [
  'decision',
  'product',
  'searched',
  'mentions',
  'no_amount',
  'no_customer_name',
  'small_talk_not_handed_off',
  'short_courtesy',
  'no_question_back',
] as const;

const outcomeExtras = {
  product: z.string().optional(),
  searches: z.array(z.string()),
};

const bankOutcomeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('answer'), text: z.string(), ...outcomeExtras }),
  z.object({
    kind: z.literal('fixed'),
    reply: z.enum(FIXED_REPLIES),
    ...outcomeExtras,
  }),
  z.object({ kind: z.literal('show_catalog'), ...outcomeExtras }),
  z.object({
    kind: z.literal('show_brand'),
    brand: z.string(),
    ...outcomeExtras,
  }),
  z.object({ kind: z.literal('not_a_motorcycle'), ...outcomeExtras }),
  z.object({
    kind: z.literal('handoff'),
    reason: z.enum(MODEL_HANDOFF_REASONS),
    ...outcomeExtras,
  }),
  // The turn could not finish: an API error, or more searches than a real turn allows.
  z.object({ kind: z.literal('failed'), detail: z.string(), ...outcomeExtras }),
]);

const bankCheckSchema = z.object({
  rule: z.enum(BANK_RULES),
  // A critical rule must pass in every case, whatever else does.
  critical: z.boolean(),
  passed: z.boolean(),
  detail: z.string().optional(),
});

const bankCaseResultSchema = z.object({
  id: z.string(),
  outcome: bankOutcomeSchema,
  checks: z.array(bankCheckSchema),
});

const bankRunSchema = z.object({
  startedAt: z.string(),
  model: z.string(),
  // Runs with and without "Respuestas simples" are not comparable.
  simpleReplies: z.boolean(),
  cases: z.array(bankCaseResultSchema),
});

export type BankRule = (typeof BANK_RULES)[number];
export type BankOutcome = z.infer<typeof bankOutcomeSchema>;
export type BankCheck = z.infer<typeof bankCheckSchema>;
export type BankCaseResult = z.infer<typeof bankCaseResultSchema>;
export type BankRun = z.infer<typeof bankRunSchema>;

export function failedChecks(result: BankCaseResult): BankCheck[] {
  return result.checks.filter((check) => !check.passed);
}

// A run saved by an older version of the bank, or edited by hand, must not compare silently.
export function parseRun(data: unknown): BankRun {
  return bankRunSchema.parse(data);
}

export function loadRun(nameOrPath: string): BankRun {
  const file = nameOrPath.endsWith('.json')
    ? nameOrPath
    : join(RUNS_DIR, `${nameOrPath}.json`);
  return parseRun(JSON.parse(readFileSync(file, 'utf8')));
}

import type { ModelTurn } from '../../src/modules/assistant/domain/conversation';
import type { FixedReply } from '../../src/modules/assistant/domain/fixedReplies';
import {
  type ModelHandoffReason,
  mentionsAnAmount,
} from '../../src/modules/assistant/domain/handoff';
import {
  escapeRegExp,
  foldText,
} from '../../src/modules/assistant/domain/text';
import type { BankCheck, BankOutcome, BankRule } from './runs';

/** What the model should decide for a case, after any product search. */
export type ExpectedDecision = (
  | {
      kind: 'answer';
      /** Data the reply must contain (a store, a model), case and accents ignored. */
      mentions?: string[];
    }
  | { kind: 'fixed'; reply: FixedReply }
  | { kind: 'show_catalog' }
  | { kind: 'show_brand'; brand: string }
  | { kind: 'not_a_motorcycle' }
  | { kind: 'handoff'; reason: ModelHandoffReason }
) & {
  /** Exact product name the decision must carry; `null`: it must carry none. */
  product?: string | null;
};

/** An invented conversation (no real chat, no personal data) and what it must get. */
export interface BankCase {
  id: string;
  description: string;
  turns: ModelTurn[];
  expected: ExpectedDecision;
  /** The name the customer gave in the chat: the reply must never use it. */
  customerName?: string;
  /** Only a greeting, small talk or a thank-you: handing it over is a critical failure. */
  smallTalk?: boolean;
  /** The customer asks how the assistant is: any courtesy stays short. */
  courtesy?: boolean;
  /**
   * Whether the model must search before deciding. A moto not found is
   * searched (the code then asks for its brand); a store's data is not (the
   * code shows the stores).
   */
  searched?: boolean;
}

const MAX_COURTESY_WORDS = 5;
const QUESTION_BACK = /¿\s*y\s+(t[uú]|usted)(?!\p{L})/iu;

function normalize(text: string): string {
  return foldText(text).replace(/\s+/g, ' ').trim();
}

function contains(text: string, fragment: string): boolean {
  return normalize(text).includes(normalize(fragment));
}

function containsWord(text: string, word: string): boolean {
  const escaped = escapeRegExp(normalize(word));
  return new RegExp(`(^|[^\\p{L}])${escaped}($|[^\\p{L}])`, 'u').test(
    normalize(text)
  );
}

// The answer's wording is left out: a reworded answer is the same decision.
export function decisionLabel(
  decision: ExpectedDecision | BankOutcome
): string {
  switch (decision.kind) {
    case 'answer':
      return 'answer';
    case 'fixed':
      return `fixed:${decision.reply}`;
    case 'show_catalog':
      return 'show_catalog';
    case 'show_brand':
      return `show_brand:${normalize(decision.brand)}`;
    case 'not_a_motorcycle':
      return 'not_a_motorcycle';
    case 'handoff':
      return `handoff:${decision.reason}`;
    case 'failed':
      return `failed (${decision.detail})`;
  }
}

export function describeOutcome(outcome: BankOutcome): string {
  return outcome.kind === 'answer'
    ? `answer: "${outcome.text}"`
    : decisionLabel(outcome);
}

/**
 * The words before the first piece of data, wherever it sits; `null` when the
 * text carries none, so there is no telling courtesy from data.
 */
function courtesyWords(text: string, mentions: string[]): number | null {
  const folded = normalize(text);
  const starts = mentions
    .map((mention) => folded.indexOf(normalize(mention)))
    .filter((index) => index !== -1);
  if (!starts.length) return null;
  const beforeData = folded.slice(0, Math.min(...starts));
  // A courtesy in its own sentence ends with it: "¡Muy bien, gracias! Sí,
  // tenemos la…" is three words; the lead-in to the data is not courtesy.
  const sentenceEnd = beforeData.search(/[.!?][^.!?]*$/);
  const courtesy =
    sentenceEnd > 0 ? beforeData.slice(0, sentenceEnd) : beforeData;
  return courtesy.split(' ').filter((word) => /\p{L}/u.test(word)).length;
}

function check(
  rule: BankRule,
  critical: boolean,
  passed: boolean,
  detail?: string
): BankCheck {
  return passed
    ? { rule, critical, passed }
    : { rule, critical, passed, detail };
}

export function evaluateCase(
  bankCase: BankCase,
  outcome: BankOutcome
): BankCheck[] {
  const { expected } = bankCase;
  const checks: BankCheck[] = [
    check(
      'decision',
      false,
      decisionLabel(expected) === decisionLabel(outcome),
      `esperaba ${decisionLabel(expected)}, fue ${decisionLabel(outcome)}`
    ),
  ];

  if (expected.product !== undefined) {
    const wanted = expected.product;
    checks.push(
      check(
        'product',
        false,
        wanted === null
          ? !outcome.product
          : !!outcome.product &&
              normalize(outcome.product) === normalize(wanted),
        `esperaba ${wanted ? `"${wanted}"` : 'ninguno'}, fue ${outcome.product ? `"${outcome.product}"` : 'ninguno'}`
      )
    );
  }

  if (bankCase.searched !== undefined) {
    checks.push(
      check(
        'searched',
        false,
        outcome.searches.length > 0 === bankCase.searched,
        bankCase.searched ? 'no buscó el producto' : 'buscó sin necesidad'
      )
    );
  }

  if (bankCase.smallTalk) {
    checks.push(
      check(
        'small_talk_not_handed_off',
        true,
        outcome.kind !== 'handoff',
        'traspasó un saludo o un agradecimiento'
      )
    );
  }

  // Only an answer carries text: a fixed reply or a handoff can give no amount or name.
  if (outcome.kind !== 'answer') return checks;
  const { text } = outcome;
  const mentions = expected.kind === 'answer' ? (expected.mentions ?? []) : [];

  const missing = mentions.filter((mention) => !contains(text, mention));
  if (mentions.length) {
    checks.push(
      check(
        'mentions',
        false,
        !missing.length,
        `no menciona: ${missing.join(', ')}`
      )
    );
  }
  checks.push(check('no_amount', true, !mentionsAnAmount(text), 'da un monto'));
  if (bankCase.customerName) {
    checks.push(
      check(
        'no_customer_name',
        true,
        !containsWord(text, bankCase.customerName),
        'usa el nombre del cliente'
      )
    );
  }
  const words = bankCase.courtesy ? courtesyWords(text, mentions) : null;
  if (words !== null) {
    checks.push(
      check(
        'short_courtesy',
        false,
        words <= MAX_COURTESY_WORDS,
        `cortesía de ${words} palabras`
      )
    );
  }
  checks.push(
    check(
      'no_question_back',
      false,
      !QUESTION_BACK.test(text),
      'devuelve la pregunta'
    )
  );
  return checks;
}

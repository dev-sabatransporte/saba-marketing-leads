import { ASSISTANT_WELCOME_DECIDERS } from '@repo/schemas';
import type { FixedTextChoice } from './fixedTexts';
import type { HandoffReason } from './handoff';

export type RunOutcome = 'answered' | 'handoff' | 'error';

/** Who chose to send the welcome: the greetings list or the model. */
export const WELCOME_DECIDERS = ASSISTANT_WELCOME_DECIDERS;
export type WelcomeDecider = (typeof WELCOME_DECIDERS)[number];

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/** Each call to the model is billed: a turn with a search makes two or more. */
export function addUsage(
  total: TokenUsage | null,
  usage: TokenUsage
): TokenUsage {
  if (!total) return usage;
  return {
    inputTokens: total.inputTokens + usage.inputTokens,
    outputTokens: total.outputTokens + usage.outputTokens,
    cacheReadTokens: total.cacheReadTokens + usage.cacheReadTokens,
    cacheWriteTokens: total.cacheWriteTokens + usage.cacheWriteTokens,
  };
}

/** A tool the model used in a turn; `resultCount` is `null` if Saba did not answer. */
export interface ToolCall {
  tool: 'search_products';
  query: string;
  resultCount: number | null;
}

/** One assistant turn, for reviewing how it is doing and what it costs. */
export interface NewAssistantRun {
  conversationId: string;
  inboundMessageIds: string[];
  sentMessageId: string | null;
  outcome: RunOutcome;
  reason: string | null;
  errorDetail: string | null;
  model: string | null;
  usage: TokenUsage | null;
  toolCalls: ToolCall[];
  /** The fixed text the message was, if the code wrote it. */
  fixedText: FixedTextChoice | null;
  /** Who decided to send the welcome: the greetings list or the model. */
  decidedBy?: WelcomeDecider | null;
  /** WhatsApp rejected the buttons and the same text went out without them. */
  fellBackToText?: boolean;
  /** The moto without stock the turn was about, by its name in Saba. */
  outOfStockProduct?: string | null;
  latencyMs: number;
  /** From the assistant's clock: the reply limits are counted against it. */
  createdAt: Date;
}

/**
 * What the team sees behind a message the assistant sent: its searches, the
 * fixed text it was and, if it handed over, why. Never the error detail:
 * that is for operators.
 */
export type MessageExplanation = {
  toolCalls: ToolCall[];
  fixedText: FixedTextChoice | null;
  decidedBy: WelcomeDecider | null;
  fellBackToText: boolean;
} & ({ outcome: 'answered' } | { outcome: 'handoff'; reason: HandoffReason });

const DAY_MS = 24 * 60 * 60 * 1000;
/** Long enough to review a quarter; past it, the runs only take up space. */
export const RUN_RETENTION_DAYS = 90;

/** Runs created before this moment are purged. */
export function runRetentionCutoff(now: Date): Date {
  return new Date(now.getTime() - RUN_RETENTION_DAYS * DAY_MS);
}

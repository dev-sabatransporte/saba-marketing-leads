import type {
  MessageExplanation,
  NewAssistantRun,
} from '../../../domain/AssistantRun';
import type { FixedText } from '../../../domain/fixedTexts';
import type { RunsTally } from '../../../domain/weeklySummary';

export interface AssistantRunsRepositoryPort {
  record(run: NewAssistantRun): Promise<void>;
  /** Turns that sent the customer an answer (not a handoff notice) since `since`. */
  countReplies(filter: {
    since: Date;
    conversationId?: string;
  }): Promise<number>;
  /** The variation of `text` this chat got last since `since`; `null` if none. */
  lastFixedTextVariant(filter: {
    conversationId: string;
    text: FixedText;
    since: Date;
  }): Promise<number | null>;
  /** This chat got similar motos for `product` (case aside) since `since`. */
  offeredSimilarMotos(filter: {
    conversationId: string;
    product: string;
    since: Date;
  }): Promise<boolean>;
  /** From the run that sent this message; `null` if no run did. */
  explainSentMessage(messageId: string): Promise<MessageExplanation | null>;
  /** The runs created in `[from, to]`, added up for the weekly summary. */
  tally(window: { from: Date; to: Date }): Promise<RunsTally>;
  /** Returns how many were deleted. */
  deleteCreatedBefore(cutoff: Date): Promise<number>;
}

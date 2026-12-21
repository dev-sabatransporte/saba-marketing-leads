import type { TokenUsage } from '../../../domain/AssistantRun';
import type { ModelTurn } from '../../../domain/conversation';
import type { FixedReply } from '../../../domain/fixedReplies';
import type { ModelHandoffReason } from '../../../domain/handoff';
import type { Product } from '../../../domain/product';

/**
 * The model answers the customer, picks one of the fixed texts (so it writes
 * no output for a greeting, a thank-you or a price question), shows the
 * brands with stock to a customer asking for motos in general (or a
 * brand's motos to one naming only a brand), says only motos are sold to
 * one asking for something else, hands the
 * chat to a person, or asks for a product search and waits for its result.
 */
export type ModelDecision =
  | { kind: 'answer'; text: string }
  | {
      kind: 'fixed';
      reply: FixedReply;
      /** With `pricing`: the exact name of the one moto found it asks about. */
      product?: string;
    }
  | { kind: 'show_catalog' }
  /** The brand as the customer named it: the code finds it in the catalog. */
  | { kind: 'show_brand'; brand: string }
  /** A product that is not a moto: the code says only motos are sold. */
  | { kind: 'not_a_motorcycle' }
  | {
      kind: 'handoff';
      reason: ModelHandoffReason;
      /** With `out_of_stock`: the exact name of the product without stock. */
      product?: string;
    }
  | { kind: 'search_products'; callId: string; query: string };

export type ModelReply = ModelDecision & {
  /** The model that actually answered (a fallback model after a refusal). */
  model: string;
  usage: TokenUsage;
};

/** A search the model asked for in this turn, with what Saba returned. */
export interface ProductSearch {
  callId: string;
  query: string;
  products: Product[];
}

export interface AssistantModelPort {
  /** Throws `ModelUnavailableError` when there is no usable reply. */
  reply(input: {
    instructions: string;
    turns: ModelTurn[];
    searches: ProductSearch[];
    /** Shortest possible answers: the output cap drops, so a longer one is cut and unusable. */
    simpleReplies: boolean;
  }): Promise<ModelReply>;
}

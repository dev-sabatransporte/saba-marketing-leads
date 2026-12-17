import { Inject, Injectable } from '@nestjs/common';
import { ModelUnavailableError } from '../../domain/AssistantErrors';
import {
  addUsage,
  type NewAssistantRun,
  type TokenUsage,
  type ToolCall,
} from '../../domain/AssistantRun';
import {
  aPersonHasTheChat,
  type ModelTurn,
  toModelTurns,
  withinReplyWindow,
} from '../../domain/conversation';
import { withIntroduction } from '../../domain/fixedReplies';
import {
  type FixedText,
  type FixedTextChoice,
  pickVariant,
  wordingOf,
} from '../../domain/fixedTexts';
import {
  type HandoffReason,
  handoffNoticeFor,
  mentionsAnAmount,
} from '../../domain/handoff';
import { buildInstructions } from '../../domain/instructions';
import { withMapLinks } from '../../domain/mapLinks';
import {
  MAX_PRODUCT_SEARCHES,
  tooManySearchesDetail,
} from '../../domain/product';
import {
  contactWindowStart,
  startOfVenezuelanDay,
} from '../../domain/replyLimits';
import { ASSISTANT_TOKENS } from '../../tokens';
import type {
  RunAssistantTurnPort,
  TurnResult,
} from '../ports/in/RunAssistantTurnPort';
import type {
  AssistantModelPort,
  ModelReply,
  ProductSearch,
} from '../ports/out/AssistantModelPort';
import type { AssistantRunsRepositoryPort } from '../ports/out/AssistantRunsRepositoryPort';
import type { AssistantSettingsRepositoryPort } from '../ports/out/AssistantSettingsRepositoryPort';
import type { ChatChannelPort } from '../ports/out/ChatChannelPort';
import type { ClockPort } from '../ports/out/ClockPort';
import type { ProductCatalogPort } from '../ports/out/ProductCatalogPort';
import type { RandomPort } from '../ports/out/RandomPort';
import type { StoresSourcePort } from '../ports/out/StoresSourcePort';

// Enough context for a short WhatsApp exchange without paying for old chats.
const HISTORY_LIMIT = 20;

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

type RunFields = Pick<
  NewAssistantRun,
  | 'sentMessageId'
  | 'outcome'
  | 'reason'
  | 'errorDetail'
  | 'model'
  | 'usage'
  | 'fixedText'
>;

interface Billed {
  model: string | null;
  usage: TokenUsage | null;
}

/** Where a turn's message goes, how it is recorded and how it is worded. */
interface Outbox {
  conversationId: string;
  run: (fields: RunFields) => Promise<void>;
  /** Puts the introduction in front on the first reply since the chat opened. */
  say: (text: string) => string;
  /** A variation of `text` other than the last one this chat got since it opened. */
  pick: (text: FixedText) => Promise<FixedTextChoice>;
}

/** What goes out: the model's words, or a fixed text in one of its variations. */
type Message =
  | { text: string; fixedText: null }
  | { fixedText: FixedTextChoice };

function wordsOf(message: Message): string {
  return message.fixedText ? wordingOf(message.fixedText) : message.text;
}

type Decision =
  | {
      kind: 'reply';
      reply: Exclude<ModelReply, { kind: 'search_products' }>;
      billed: Billed;
    }
  | { kind: 'failed'; errorDetail: string; billed: Billed };

/**
 * One assistant turn: the customer messages gathered while it waited in, at
 * most one message out, and a row in `assistant_runs` for every attempt. When it must not or cannot
 * answer it hands the chat to a person ("Necesita asesor") and goes silent
 * until then. Switched off, or with nothing pending, it does nothing.
 * Past the day's limit it stays silent for everyone until midnight in
 * Venezuela; past a contact's limit it hands that chat over.
 */
@Injectable()
export class RunAssistantTurnUseCase implements RunAssistantTurnPort {
  constructor(
    @Inject(ASSISTANT_TOKENS.Settings)
    private readonly settings: AssistantSettingsRepositoryPort,
    @Inject(ASSISTANT_TOKENS.Channel) private readonly channel: ChatChannelPort,
    @Inject(ASSISTANT_TOKENS.Stores) private readonly stores: StoresSourcePort,
    @Inject(ASSISTANT_TOKENS.Products)
    private readonly products: ProductCatalogPort,
    @Inject(ASSISTANT_TOKENS.Model) private readonly model: AssistantModelPort,
    @Inject(ASSISTANT_TOKENS.Runs)
    private readonly runs: AssistantRunsRepositoryPort,
    @Inject(ASSISTANT_TOKENS.Clock) private readonly clock: ClockPort,
    @Inject(ASSISTANT_TOKENS.Random) private readonly random: RandomPort
  ) {}

  async execute({
    conversationId,
    messageIds,
  }: {
    conversationId: string;
    messageIds: string[];
  }): Promise<TurnResult> {
    // Read on every turn: switching it off during the wait applies too.
    const { enabled, simpleReplies, dailyReplyLimit, perContactDailyLimit } =
      await this.settings.get();
    if (!enabled) return 'disabled';

    const chat = await this.channel.read(conversationId, HISTORY_LIMIT);
    if (
      !chat?.waId ||
      aPersonHasTheChat(chat) ||
      !withinReplyWindow(chat.lastInboundAt, this.clock.now())
    ) {
      return 'ignored';
    }

    const now = this.clock.now();
    // No handoff here: the team sees the panel's notice instead, and handing
    // every chat over would leave them a pile of "Necesita asesor".
    if (
      (await this.runs.countReplies({ since: startOfVenezuelanDay(now) })) >=
      dailyReplyLimit
    ) {
      return 'daily_limit';
    }

    const startedAt = now.getTime();
    const toolCalls: ToolCall[] = [];
    const run = (fields: RunFields): Promise<void> => {
      const finishedAt = this.clock.now();
      return this.runs.record({
        conversationId,
        inboundMessageIds: messageIds,
        latencyMs: finishedAt.getTime() - startedAt,
        toolCalls: [...toolCalls],
        createdAt: finishedAt,
        ...fields,
      });
    };
    // The first reply since the chat (re)opened says a bot is answering.
    const say = (text: string): string =>
      chat.assistantRepliedSinceOpened ? text : withIntroduction(text, now);
    // Since the chat (re)opened: a reopened chat may get any variation again.
    const pick = async (text: FixedText): Promise<FixedTextChoice> =>
      pickVariant(
        text,
        await this.runs.lastFixedTextVariant({
          conversationId,
          text,
          since: chat.openedAt,
        }),
        this.random.next()
      );
    const outbox: Outbox = { conversationId, run, say, pick };
    const handOver = (
      reason: HandoffReason,
      details: Pick<RunFields, 'errorDetail' | 'model' | 'usage'>
    ): Promise<TurnResult> => this.handOver(outbox, reason, details);

    // The handoff mark keeps it to a single one: the chat stays silent until resolved.
    if (
      (await this.runs.countReplies({
        since: contactWindowStart(now),
        conversationId,
      })) >= perContactDailyLimit
    ) {
      return handOver('limit_reached', {
        errorDetail: null,
        model: null,
        usage: null,
      });
    }
    // One image among the texts is enough: someone has to open it.
    const batch = chat.messages.filter((m) => messageIds.includes(m.id));
    if (batch.some((m) => m.type !== 'text')) {
      return handOver('non_text', {
        errorDetail: null,
        model: null,
        usage: null,
      });
    }
    const turns = toModelTurns(chat.messages, messageIds);
    if (!turns.length) return 'ignored';

    await this.channel.showTyping(conversationId);

    const { stores, misconfigured } = await this.stores.current();
    if (misconfigured) {
      return handOver('error', {
        errorDetail: 'Saba rechazó la llave del asistente o falta configurarla',
        model: null,
        usage: null,
      });
    }

    const decision = await this.decide(
      buildInstructions(stores, { simpleReplies }),
      turns,
      simpleReplies,
      toolCalls
    );
    if (decision.kind === 'failed') {
      return handOver('error', {
        errorDetail: decision.errorDetail,
        ...decision.billed,
      });
    }
    const { reply, billed } = decision;
    // The model takes seconds: a person may have taken the chat meanwhile.
    const latest = await this.channel.read(conversationId, HISTORY_LIMIT);
    if (!latest || aPersonHasTheChat(latest)) {
      await run({
        sentMessageId: null,
        outcome: 'error',
        reason: 'person_took_over',
        errorDetail: 'una persona tomó el chat mientras el modelo respondía',
        fixedText: null,
        ...billed,
      });
      return 'ignored';
    }
    if (reply.kind === 'handoff') {
      return handOver(reply.reason, { errorDetail: null, ...billed });
    }
    if (reply.kind === 'fixed') {
      return this.answer(
        outbox,
        { fixedText: await outbox.pick(reply.reply) },
        { reason: reply.reply, errorDetail: null, ...billed }
      );
    }
    if (mentionsAnAmount(reply.text)) {
      return this.answer(
        outbox,
        { fixedText: await outbox.pick('pricing') },
        {
          reason: 'pricing',
          errorDetail: 'la respuesta mencionaba un monto; no se envió',
          ...billed,
        }
      );
    }
    return this.answer(
      outbox,
      { text: withMapLinks(reply.text, stores), fixedText: null },
      { reason: null, errorDetail: null, ...billed }
    );
  }

  /** Sends the reply; if WhatsApp rejects it, someone has to pick the chat up. */
  private async answer(
    outbox: Outbox,
    message: Message,
    details: Pick<RunFields, 'reason' | 'errorDetail' | 'model' | 'usage'>
  ): Promise<TurnResult> {
    const { conversationId, run, say } = outbox;
    let sentMessageId: string;
    try {
      sentMessageId = (
        await this.channel.sendAsAssistant(
          conversationId,
          say(wordsOf(message))
        )
      ).id;
    } catch (error: unknown) {
      return this.handOver(outbox, 'error', {
        errorDetail: `send_failed: ${describe(error)}`,
        model: details.model,
        usage: details.usage,
      });
    }

    // Outside the try: a failure here must not log a reply that did go out as failed.
    await run({
      ...details,
      sentMessageId,
      outcome: 'answered',
      fixedText: message.fixedText,
    });
    return 'answered';
  }

  /**
   * Asks the model until it answers or hands over, running on Saba each
   * product search it asks for. Every search lands in `toolCalls`, so the
   * run records it whatever happens next.
   */
  private async decide(
    instructions: string,
    turns: ModelTurn[],
    simpleReplies: boolean,
    toolCalls: ToolCall[]
  ): Promise<Decision> {
    const searches: ProductSearch[] = [];
    let billed: Billed = { model: null, usage: null };
    for (;;) {
      let reply: ModelReply;
      try {
        reply = await this.model.reply({
          instructions,
          turns,
          searches,
          simpleReplies,
        });
      } catch (error: unknown) {
        const unavailable =
          error instanceof ModelUnavailableError ? error : null;
        const detail = describe(error);
        return {
          kind: 'failed',
          errorDetail: unavailable
            ? `${unavailable.reason}: ${detail}`
            : detail,
          billed: unavailable?.billed
            ? {
                model: unavailable.billed.model,
                usage: addUsage(billed.usage, unavailable.billed.usage),
              }
            : billed,
        };
      }
      billed = {
        model: reply.model,
        usage: addUsage(billed.usage, reply.usage),
      };
      if (reply.kind !== 'search_products') {
        return { kind: 'reply', reply, billed };
      }
      if (searches.length === MAX_PRODUCT_SEARCHES) {
        return {
          kind: 'failed',
          errorDetail: tooManySearchesDetail(),
          billed,
        };
      }

      const { callId, query } = reply;
      try {
        const products = await this.products.search(query);
        toolCalls.push({
          tool: 'search_products',
          query,
          resultCount: products.length,
        });
        searches.push({ callId, query, products });
      } catch (error: unknown) {
        // Saba down, slow, rate-limited or the key rejected: never a guess.
        toolCalls.push({ tool: 'search_products', query, resultCount: null });
        return {
          kind: 'failed',
          errorDetail: `search_products: ${describe(error)}`,
          billed,
        };
      }
    }
  }

  /**
   * Marks the chat for a person, tells the customer with a fixed text and
   * records why. The mark goes first: if it fails nothing is sent and the
   * assistant does not keep answering a chat it meant to hand over; if only
   * the notice fails, someone still picks the chat up.
   */
  private async handOver(
    { conversationId, run, say, pick }: Outbox,
    reason: HandoffReason,
    details: Pick<RunFields, 'errorDetail' | 'model' | 'usage'>
  ): Promise<TurnResult> {
    await this.channel.requestHandoff(conversationId, reason);
    const notice = await pick(handoffNoticeFor(reason));
    let sentMessageId: string | null = null;
    let noticeError: string | null = null;
    try {
      sentMessageId = (
        await this.channel.sendAsAssistant(
          conversationId,
          say(wordingOf(notice))
        )
      ).id;
    } catch (error: unknown) {
      noticeError = `aviso no enviado: ${describe(error)}`;
    }
    await run({
      ...details,
      sentMessageId,
      outcome: 'handoff',
      reason,
      // Only if it went out: the customer never read a notice that failed.
      fixedText: sentMessageId ? notice : null,
      errorDetail:
        [details.errorDetail, noticeError].filter(Boolean).join('; ') || null,
    });
    return 'handoff';
  }
}

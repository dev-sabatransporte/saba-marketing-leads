import { Inject, Injectable } from '@nestjs/common';
import {
  CatalogUnavailableError,
  ModelUnavailableError,
} from '../../domain/AssistantErrors';
import {
  addUsage,
  type NewAssistantRun,
  type TokenUsage,
  type ToolCall,
  type WelcomeDecider,
} from '../../domain/AssistantRun';
import {
  brandsList,
  brandsListAsText,
  type CatalogPick,
  catalogPick,
  matchBrand,
  motoDetail,
  motosList,
  motosListAsText,
  motosListBody,
  SEE_BRANDS_BUTTON,
} from '../../domain/catalogTour';
import {
  aPersonHasTheChat,
  isTap,
  type ModelTurn,
  toModelTurns,
  withinReplyWindow,
} from '../../domain/conversation';
import { customerFirstName } from '../../domain/customerName';
import { withOneEmoji, withoutEmoji } from '../../domain/emoji';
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
import type { Store } from '../../domain/instructions';
import { buildInstructions } from '../../domain/instructions';
import { withMapLinks } from '../../domain/mapLinks';
import {
  type PricedMoto,
  pricedMoto,
  pricingButtons,
  pricingText,
} from '../../domain/pricing';
import {
  type CatalogMoto,
  MAX_PRODUCT_SEARCHES,
  type Product,
  tooManySearchesDetail,
} from '../../domain/product';
import {
  contactWindowStart,
  startOfVenezuelanDay,
} from '../../domain/replyLimits';
import {
  isOutOfStockAdvisorTap,
  noSimilarMotosButtons,
  noSimilarMotosText,
  productNamed,
  productOfRow,
  rowTitleQuery,
  similarMotos,
  similarMotosAsText,
  similarMotosList,
  type WantedMoto,
} from '../../domain/similarMotos';
import {
  type StoresPick,
  storeDetail,
  storesList,
  storesListAsText,
  storesPick,
} from '../../domain/storesTour';
import {
  chosenWelcomeOption,
  isOnlyGreeting,
  welcomeAsText,
  welcomeOptions,
} from '../../domain/welcome';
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
import type {
  ChatChannelPort,
  InteractiveMessage,
} from '../ports/out/ChatChannelPort';
import type { ClockPort } from '../ports/out/ClockPort';
import type { ProductCatalogPort } from '../ports/out/ProductCatalogPort';
import type { RandomPort } from '../ports/out/RandomPort';
import type { StoresSourcePort } from '../ports/out/StoresSourcePort';

// Enough context for a short WhatsApp exchange without paying for old chats.
const HISTORY_LIMIT = 20;

const BRANDS_FIRST_PAGE: CatalogPick = { kind: 'brands', page: 1 };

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
  | 'decidedBy'
  | 'fellBackToText'
  | 'outOfStockProduct'
>;

interface Billed {
  model: string | null;
  usage: TokenUsage | null;
}

/** Where a turn's message goes, how it is recorded and how it is worded. */
interface Outbox {
  conversationId: string;
  /** When the chat (re)opened: what came before belongs to another conversation. */
  openedAt: Date;
  run: (fields: RunFields) => Promise<void>;
  /** Its words, with the introduction in front on the first reply since the chat opened. */
  say: (message: Message) => string;
  /** A variation of `text` other than the last one this chat got since it opened. */
  pick: (text: FixedText) => Promise<FixedTextChoice>;
}

/**
 * What goes out: the model's words, or a fixed text in one of its
 * variations, worded as is or, with `text`, filled in by the code.
 */
type Message =
  | { text: string; fixedText: FixedTextChoice | null }
  | { fixedText: FixedTextChoice };

/** Buttons or a list that go with a message's words, and its wording should WhatsApp reject them. */
interface ReplyOptions {
  withText: (text: string) => InteractiveMessage;
  asText: (text: string) => string;
}

/** What went out: with `fellBackToText`, the text alone, and `detail` says why. */
interface Sent {
  id: string;
  fellBackToText: boolean;
  detail: string | null;
}

function welcomeButtons(advisorButton: boolean): ReplyOptions {
  return {
    withText: (text) => ({
      kind: 'buttons',
      body: text,
      buttons: welcomeOptions(advisorButton),
    }),
    asText: (text) => welcomeAsText(text, advisorButton),
  };
}

function storesOptions(stores: Store[], page: number): ReplyOptions {
  return {
    withText: (text) => storesList(text, stores, page),
    asText: (text) => storesListAsText(text, stores),
  };
}

function brandsOptions(brands: string[], page: number): ReplyOptions {
  return {
    withText: (text) => brandsList(text, brands, page),
    asText: (text) => brandsListAsText(text, brands),
  };
}

function motosOptions(
  brand: string,
  motos: CatalogMoto[],
  page: number
): ReplyOptions {
  return {
    withText: (text) => motosList(text, brand, motos, page),
    asText: (text) => motosListAsText(text, motos),
  };
}

function similarOptions(
  motos: CatalogMoto[],
  advisorButton: boolean
): ReplyOptions {
  return {
    withText: (text) => similarMotosList(text, motos, advisorButton),
    asText: (text) => similarMotosAsText(text, motos),
  };
}

// Without the buttons the words already say what to do: see the brands or ask for a person.
function noSimilarOptions(advisorButton: boolean): ReplyOptions {
  return {
    withText: (text) => ({
      kind: 'buttons',
      body: text,
      buttons: noSimilarMotosButtons(advisorButton),
    }),
    asText: (text) => text,
  };
}

// Without the button the words already offer the brands: the customer can write it.
const seeBrandsOptions: ReplyOptions = {
  withText: (text) => ({
    kind: 'buttons',
    body: text,
    buttons: [SEE_BRANDS_BUTTON],
  }),
  asText: (text) => text,
};

function wordsOf(message: Message): string {
  return 'text' in message ? message.text : wordingOf(message.fixedText);
}

// Without the buttons the words already offer the stores: the customer can ask.
function pricingOptions(advisorButton: boolean): ReplyOptions {
  return {
    withText: (text) => ({
      kind: 'buttons',
      body: text,
      buttons: pricingButtons(advisorButton),
    }),
    asText: (text) => text,
  };
}

type Decision =
  | {
      kind: 'reply';
      reply: Exclude<ModelReply, { kind: 'search_products' }>;
      billed: Billed;
      /** What Saba returned to the model's searches, to look up the product it names. */
      searches: ProductSearch[];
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
    const {
      enabled,
      simpleReplies,
      advisorButton,
      dailyReplyLimit,
      perContactDailyLimit,
    } = await this.settings.get();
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
    // The first reply since the chat (re)opened says a bot is answering, and
    // greets by name: the only place the name goes. Its 🤖 is the message's
    // one emoji, so the words with it go without theirs.
    const say = (message: Message): string => {
      if (chat.assistantRepliedSinceOpened) return wordsOf(message);
      return withIntroduction(
        withoutEmoji(wordsOf(message)),
        now,
        customerFirstName(chat.customer)
      );
    };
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
    const outbox: Outbox = {
      conversationId,
      openedAt: chat.openedAt,
      run,
      say,
      pick,
    };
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
    const batch = chat.messages.filter((m) => messageIds.includes(m.id));
    // Asked in so many words: no need to ask the model what they want. With
    // the button off it still counts: writing it is always a way out.
    if (batch.some((m) => chosenWelcomeOption(m) === 'welcome_advisor')) {
      return handOver('customer_requested', {
        errorDetail: null,
        model: null,
        usage: null,
      });
    }
    // Asked for next to a moto without stock: a stock handoff, with the general notice.
    if (batch.some(isOutOfStockAdvisorTap)) {
      return this.handOver(
        outbox,
        'out_of_stock',
        { errorDetail: null, model: null, usage: null },
        'handoff_notice'
      );
    }
    // One image among the texts is enough: someone has to open it. A tap
    // reads as the title of the option, like text.
    if (batch.some((m) => m.type !== 'text' && !isTap(m))) {
      return handOver('non_text', {
        errorDetail: null,
        model: null,
        usage: null,
      });
    }
    const turns = toModelTurns(chat.messages, messageIds);
    if (!turns.length) return 'ignored';
    // A plain "hola" needs no model: cheaper, faster and always the same.
    if (isOnlyGreeting(batch.map((m) => m.body ?? ''))) {
      return this.welcome(outbox, 'list', advisorButton, {
        model: null,
        usage: null,
      });
    }

    await this.channel.showTyping(conversationId);

    const { stores, misconfigured } = await this.stores.current();
    if (misconfigured) {
      return handOver('error', {
        errorDetail: 'Saba rechazó la llave del asistente o falta configurarla',
        model: null,
        usage: null,
      });
    }

    // "Sedes y horarios" and its list need no model: the stores are at hand.
    // The latest message decides, as it would for the model.
    const lastMessage = batch.at(-1);
    const knownStores = stores ?? [];
    const tourPick = lastMessage ? storesPick(lastMessage, knownStores) : null;
    if (
      tourPick ||
      (lastMessage && chosenWelcomeOption(lastMessage) === 'welcome_stores')
    ) {
      return this.storesTour(outbox, knownStores, tourPick);
    }
    // "Productos" and its lists need no model either: Saba has the stock.
    const productsPick = lastMessage ? catalogPick(lastMessage) : null;
    if (
      productsPick ||
      (lastMessage && chosenWelcomeOption(lastMessage) === 'welcome_products')
    ) {
      return this.catalogTour(
        outbox,
        productsPick ?? BRANDS_FIRST_PAGE,
        lastMessage?.body ?? null,
        advisorButton,
        { model: null, usage: null }
      );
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
    const { reply, billed, searches } = decision;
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
    if (reply.kind === 'handoff' && reply.reason === 'out_of_stock') {
      const wanted = productNamed(
        reply.product ?? null,
        searches.flatMap(({ products }) => products)
      );
      // Only a product Saba showed without stock: the model may name another.
      return this.outOfStock(
        outbox,
        wanted && !wanted.inStock ? wanted : null,
        { errorDetail: null, ...billed },
        advisorButton
      );
    }
    // A moto searched and not found; a store's data is never searched for.
    if (reply.kind === 'handoff' && reply.reason === 'data_not_found') {
      return searches.length
        ? this.motoNotFound(outbox, billed)
        : this.storeNotFound(outbox, knownStores, billed);
    }
    if (reply.kind === 'handoff') {
      return handOver(reply.reason, { errorDetail: null, ...billed });
    }
    if (reply.kind === 'not_a_motorcycle') {
      return this.answer(
        outbox,
        { fixedText: await outbox.pick('not_a_motorcycle') },
        { reason: null, errorDetail: null, ...billed },
        seeBrandsOptions
      );
    }
    if (reply.kind === 'show_brand') {
      return this.catalogTour(
        outbox,
        { kind: 'named_brand', name: reply.brand },
        null,
        advisorButton,
        billed
      );
    }
    if (reply.kind === 'show_catalog') {
      return this.catalogTour(
        outbox,
        BRANDS_FIRST_PAGE,
        null,
        advisorButton,
        billed
      );
    }
    if (reply.kind === 'fixed' && reply.reply === 'greeting') {
      return this.welcome(outbox, 'model', advisorButton, billed);
    }
    if (reply.kind === 'fixed' && reply.reply === 'pricing') {
      const moto = await this.pricedMoto(
        reply.product ?? null,
        searches.flatMap(({ products }) => products)
      );
      return this.pricing(outbox, moto, null, advisorButton, billed);
    }
    if (reply.kind === 'fixed') {
      return this.answer(
        outbox,
        { fixedText: await outbox.pick(reply.reply) },
        { reason: reply.reply, errorDetail: null, ...billed }
      );
    }
    // Never the moto's page: the model's words are not to be trusted here.
    if (mentionsAnAmount(reply.text)) {
      return this.pricing(
        outbox,
        null,
        'la respuesta mencionaba un monto; no se envió',
        advisorButton,
        billed
      );
    }
    return this.answer(
      outbox,
      { text: withMapLinks(withOneEmoji(reply.text), stores), fixedText: null },
      { reason: null, errorDetail: null, ...billed }
    );
  }

  /**
   * Where to see the prices, never an amount: the page of the one moto asked
   * about or the home page, inviting to visit a store, with "Sedes y
   * horarios" and, unless the setting is off, "Hablar con asesor".
   */
  private async pricing(
    outbox: Outbox,
    moto: PricedMoto | null,
    errorDetail: string | null,
    advisorButton: boolean,
    billed: Billed
  ): Promise<TurnResult> {
    const choice = await outbox.pick('pricing');
    return this.answer(
      outbox,
      { text: pricingText(choice, moto), fixedText: choice },
      { reason: 'pricing', errorDetail, ...billed },
      pricingOptions(advisorButton)
    );
  }

  /**
   * The moto a price question names, with its id: among this turn's
   * searches or, found earlier in the chat, searched again by its name.
   * `null` (the home page) when none matches or Saba does not answer.
   */
  private async pricedMoto(
    name: string | null,
    searched: Product[]
  ): Promise<PricedMoto | null> {
    if (!name) return null;
    if (productNamed(name, searched)) return pricedMoto(name, searched);
    try {
      return pricedMoto(name, await this.products.search(name));
    } catch (error: unknown) {
      if (!(error instanceof CatalogUnavailableError)) throw error;
      return null;
    }
  }

  /**
   * The welcome with its buttons, for a customer who only greets or asks for
   * help without a topic. It replaces the old greeting text.
   */
  private async welcome(
    outbox: Outbox,
    decidedBy: WelcomeDecider,
    advisorButton: boolean,
    billed: Billed
  ): Promise<TurnResult> {
    return this.answer(
      outbox,
      { fixedText: await outbox.pick('welcome') },
      { reason: 'greeting', errorDetail: null, decidedBy, ...billed },
      welcomeButtons(advisorButton)
    );
  }

  /**
   * The store the customer picked, as Saba has it now; otherwise (the
   * button, "Ver más sedes", or a row whose store is gone) the list of
   * stores, on the page asked for. With none to show, a person has to give
   * the data.
   */
  private async storesTour(
    outbox: Outbox,
    stores: Store[],
    pick: StoresPick | null
  ): Promise<TurnResult> {
    const unbilled = { model: null, usage: null };
    if (pick?.kind === 'store' && pick.store) {
      return this.answer(
        outbox,
        { text: storeDetail(pick.store), fixedText: null },
        { reason: null, errorDetail: null, ...unbilled }
      );
    }
    if (!stores.length) {
      return this.handOver(outbox, 'data_not_found', {
        errorDetail: 'no hay sedes para mostrar',
        ...unbilled,
      });
    }
    return this.answer(
      outbox,
      { fixedText: await outbox.pick('stores_list') },
      { reason: null, errorDetail: null, ...unbilled },
      storesOptions(stores, pick?.kind === 'page' ? pick.page : 1)
    );
  }

  /**
   * The catalog with stock, as Saba has it now: the moto picked, a brand's
   * motos, or the brands. A brand left without stock shows the brands again;
   * a moto left without stock gets similar motos, and no stock at all goes to
   * a person. A brand the customer named (`named_brand`) is looked up among
   * those with stock; an unknown one shows the brands. `rowTitle` is what the
   * tapped row showed.
   */
  private async catalogTour(
    outbox: Outbox,
    pick: CatalogPick | { kind: 'named_brand'; name: string },
    rowTitle: string | null,
    advisorButton: boolean,
    billed: Billed
  ): Promise<TurnResult> {
    const answered = { reason: null, errorDetail: null, ...billed };
    try {
      if (pick.kind === 'moto') {
        const moto = (await this.products.stockMotos({})).find(
          ({ id }) => id === pick.id
        );
        if (!moto) {
          return this.outOfStock(
            outbox,
            await this.rowProduct(rowTitle),
            { errorDetail: 'la moto elegida ya no tiene stock', ...billed },
            advisorButton
          );
        }
        return this.answer(
          outbox,
          { text: motoDetail(moto), fixedText: null },
          answered
        );
      }
      const tour =
        pick.kind === 'named_brand' ? await this.namedBrand(pick.name) : pick;
      if (tour.kind === 'brand') {
        const motos = await this.products.stockMotos({ brand: tour.brand });
        if (motos.length) {
          return this.answer(
            outbox,
            { text: motosListBody(tour.brand), fixedText: null },
            answered,
            motosOptions(tour.brand, motos, tour.page)
          );
        }
      }
      const brands = await this.products.stockBrands();
      if (!brands.length) {
        return this.handOver(outbox, 'out_of_stock', {
          errorDetail: 'no hay motos con stock',
          ...billed,
        });
      }
      return this.answer(
        outbox,
        { fixedText: await outbox.pick('brands_list') },
        answered,
        brandsOptions(brands, tour.kind === 'brands' ? tour.page : 1)
      );
    } catch (error: unknown) {
      // Only Saba's failures: a failed send already handed over inside answer().
      if (!(error instanceof CatalogUnavailableError)) throw error;
      return this.handOver(outbox, 'error', {
        errorDetail: `catálogo: ${describe(error)}`,
        ...billed,
      });
    }
  }

  /** A brand the customer named, as a tap on it; an unknown one opens the brands. */
  private async namedBrand(name: string): Promise<CatalogPick> {
    const brand = matchBrand(name, await this.products.stockBrands());
    return brand ? { kind: 'brand', brand, page: 1 } : BRANDS_FIRST_PAGE;
  }

  /**
   * The product a tapped row showed, found by its title: the row only keeps
   * the moto's id, and Saba lists by id only what has stock. `null` when the
   * search finds nothing, finds it in stock, or Saba does not answer.
   */
  private async rowProduct(title: string | null): Promise<WantedMoto | null> {
    if (!title) return null;
    try {
      const product = productOfRow(
        title,
        await this.products.search(rowTitleQuery(title))
      );
      return product && !product.inStock ? product : null;
    } catch (error: unknown) {
      if (!(error instanceof CatalogUnavailableError)) throw error;
      return null;
    }
  }

  /**
   * A moto without stock: up to 3 similar ones with stock, or, with none in
   * its category, the way to every brand. Once a chat got similar motos for
   * it, asking again goes to a person, and so does an unknown moto, a catalog
   * without stock or Saba not answering.
   */
  private async outOfStock(
    outbox: Outbox,
    wanted: WantedMoto | null,
    { errorDetail, ...billed }: Billed & { errorDetail: string | null },
    advisorButton: boolean
  ): Promise<TurnResult> {
    const outOfStockProduct = wanted?.name ?? null;
    const handOver = (detail: string | null): Promise<TurnResult> =>
      this.handOver(outbox, 'out_of_stock', {
        errorDetail: [errorDetail, detail].filter(Boolean).join('; ') || null,
        ...billed,
        outOfStockProduct,
      });
    if (!wanted) return handOver(null);
    if (
      await this.runs.offeredSimilarMotos({
        conversationId: outbox.conversationId,
        product: wanted.name,
        since: outbox.openedAt,
      })
    ) {
      return handOver('ya se ofrecieron parecidas de esta moto');
    }
    const answered = {
      reason: null,
      errorDetail,
      ...billed,
      outOfStockProduct,
    };
    try {
      // The first category, as in the lists: most motos have just one.
      const category = wanted.categories[0];
      const similar = category
        ? similarMotos(wanted, await this.products.stockMotos({ category }))
        : [];
      if (similar.length) {
        return this.answer(
          outbox,
          { fixedText: await outbox.pick('similar_motos') },
          answered,
          similarOptions(similar, advisorButton)
        );
      }
      if ((await this.products.stockBrands()).length) {
        return this.answer(
          outbox,
          { fixedText: await outbox.pick(noSimilarMotosText(advisorButton)) },
          answered,
          noSimilarOptions(advisorButton)
        );
      }
      return handOver('no hay motos con stock');
    } catch (error: unknown) {
      if (!(error instanceof CatalogUnavailableError)) throw error;
      return handOver(`catálogo: ${describe(error)}`);
    }
  }

  /**
   * A moto Saba does not have: the first time in the chat (since it opened)
   * the customer is asked for the brand or the exact name, with the brands
   * at hand; the second time, a person takes it, so it never loops.
   */
  private async motoNotFound(
    outbox: Outbox,
    billed: Billed
  ): Promise<TurnResult> {
    const clarified =
      (await this.runs.lastFixedTextVariant({
        conversationId: outbox.conversationId,
        text: 'not_found_clarification',
        since: outbox.openedAt,
      })) !== null;
    if (clarified) {
      return this.handOver(outbox, 'data_not_found', {
        errorDetail: 'ya se pidió la marca o el nombre exacto',
        ...billed,
      });
    }
    return this.answer(
      outbox,
      { fixedText: await outbox.pick('not_found_clarification') },
      { reason: null, errorDetail: null, ...billed },
      seeBrandsOptions
    );
  }

  /**
   * A store Saba does not have: the ones it has, every time, since asking
   * again only shows the same list. With none to show, a person gives the data.
   */
  private async storeNotFound(
    outbox: Outbox,
    stores: Store[],
    billed: Billed
  ): Promise<TurnResult> {
    if (!stores.length) {
      return this.handOver(outbox, 'data_not_found', {
        errorDetail: 'no hay sedes para mostrar',
        ...billed,
      });
    }
    return this.answer(
      outbox,
      { fixedText: await outbox.pick('store_not_found') },
      { reason: null, errorDetail: null, ...billed },
      storesOptions(stores, 1)
    );
  }

  /**
   * Sends the reply; if WhatsApp rejects it, someone has to pick the chat up.
   * With buttons or a list, a rejection first retries as plain text.
   */
  private async answer(
    outbox: Outbox,
    message: Message,
    details: Pick<
      RunFields,
      | 'reason'
      | 'errorDetail'
      | 'model'
      | 'usage'
      | 'decidedBy'
      | 'outOfStockProduct'
    >,
    options?: ReplyOptions
  ): Promise<TurnResult> {
    const { conversationId, run, say } = outbox;
    const text = say(message);
    let sent: Sent;
    try {
      sent = await this.send(conversationId, text, options);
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
      errorDetail:
        [details.errorDetail, sent.detail].filter(Boolean).join('; ') || null,
      sentMessageId: sent.id,
      outcome: 'answered',
      fixedText: message.fixedText,
      fellBackToText: sent.fellBackToText,
    });
    return 'answered';
  }

  /** Throws only if nothing went out, the plain-text retry included. */
  private async send(
    conversationId: string,
    text: string,
    options?: ReplyOptions
  ): Promise<Sent> {
    if (!options) {
      const { id } = await this.channel.sendAsAssistant(conversationId, text);
      return { id, fellBackToText: false, detail: null };
    }
    const result = await this.channel.sendInteractiveAsAssistant(
      conversationId,
      options.withText(text)
    );
    if (result.status === 'sent') {
      return { id: result.id, fellBackToText: false, detail: null };
    }
    const { id } = await this.channel.sendAsAssistant(
      conversationId,
      options.asText(text)
    );
    return {
      id,
      fellBackToText: true,
      detail: `botones rechazados: ${result.detail}`,
    };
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
        return { kind: 'reply', reply, billed, searches };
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
   * the notice fails, someone still picks the chat up. `notice` replaces the
   * one the reason goes with.
   */
  private async handOver(
    { conversationId, run, say, pick }: Outbox,
    reason: HandoffReason,
    details: Pick<
      RunFields,
      'errorDetail' | 'model' | 'usage' | 'outOfStockProduct'
    >,
    notice: FixedText = handoffNoticeFor(reason)
  ): Promise<TurnResult> {
    await this.channel.requestHandoff(conversationId, reason);
    const choice = await pick(notice);
    let sentMessageId: string | null = null;
    let noticeError: string | null = null;
    try {
      sentMessageId = (
        await this.channel.sendAsAssistant(
          conversationId,
          say({ fixedText: choice })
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
      fixedText: sentMessageId ? choice : null,
      errorDetail:
        [details.errorDetail, noticeError].filter(Boolean).join('; ') || null,
    });
    return 'handoff';
  }
}

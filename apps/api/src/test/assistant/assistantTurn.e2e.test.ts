import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { BusModule } from '../../bus.module';
import { DrizzleModule } from '../../infrastructure/database/drizzle.module';
import { ErrorsModule } from '../../infrastructure/errors/ErrorsModule';
import { LoggingModule } from '../../infrastructure/logging/LoggingModule';
import type { GetWeeklySummaryPort } from '../../modules/assistant/application/ports/in/GetWeeklySummaryPort';
import type { ReplyToDueChatsPort } from '../../modules/assistant/application/ports/in/ReplyToDueChatsPort';
import type {
  AssistantModelPort,
  ModelReply,
} from '../../modules/assistant/application/ports/out/AssistantModelPort';
import type { StoresSnapshot } from '../../modules/assistant/application/ports/out/StoresSourcePort';
import {
  CatalogUnavailableError,
  ModelUnavailableError,
} from '../../modules/assistant/domain/AssistantErrors';
import { variantsOf } from '../../modules/assistant/domain/fixedTexts';
import {
  type HandoffReason,
  handoffNoticeFor,
} from '../../modules/assistant/domain/handoff';
import type { Store } from '../../modules/assistant/domain/instructions';
import type {
  CatalogMoto,
  Product,
} from '../../modules/assistant/domain/product';
import {
  WELCOME_OPTIONS,
  welcomeAsText,
  welcomeOptions,
} from '../../modules/assistant/domain/welcome';
import { AssistantReplySweeper } from '../../modules/assistant/infrastructure/bus/AssistantReplySweeper';
import {
  assistantPendingReplies,
  assistantRuns,
  assistantSettings,
} from '../../modules/assistant/infrastructure/persistence/assistant.schema';
import { AssistantModule } from '../../modules/assistant/module';
import { ASSISTANT_TOKENS } from '../../modules/assistant/tokens';
import type { ConversationActionsPort } from '../../modules/whatsapp/application/ports/in/ConversationActionsPort';
import type { ProcessWebhookEventPort } from '../../modules/whatsapp/application/ports/in/ProcessWebhookEventPort';
import type { ReplyToConversationPort } from '../../modules/whatsapp/application/ports/in/ReplyToConversationPort';
import type { WebhookEventRepositoryPort } from '../../modules/whatsapp/application/ports/out/WebhookEventRepositoryPort';
import { MetaSendError } from '../../modules/whatsapp/domain/Chats';
import type { InteractiveMessage } from '../../modules/whatsapp/domain/interactive';
import {
  whatsappConversations,
  whatsappMessages,
} from '../../modules/whatsapp/infrastructure/persistence/whatsapp.schema';
import { WhatsAppModule } from '../../modules/whatsapp/module';
import { WHATSAPP_TOKENS } from '../../modules/whatsapp/tokens';
import {
  closeTestDb,
  getTestDb,
  resetDatabase,
  testDatabaseUrl,
} from '../support/testDatabase';

process.env.DATABASE = testDatabaseUrl();

const CUSTOMER_SENT_AT = 1_791_403_246;
let now = new Date((CUSTOMER_SENT_AT + 60) * 1000);
// At 0, with no variation sent yet, the first one goes out.
let random = 0;
const CLOSINGS = variantsOf('closing');
const HANDOFF_NOTICES = variantsOf('handoff_notice');
const CLOSING_REPLY = CLOSINGS[0] ?? '';
const HANDOFF_NOTICE = HANDOFF_NOTICES[0] ?? '';
const handoffNotice = (reason: HandoffReason): string =>
  variantsOf(handoffNoticeFor(reason))[0] ?? '';

const CATIA: Store = {
  name: 'Catia',
  address: 'Av. Sucre',
  mapUrl: 'https://maps.app.goo.gl/x',
  publicHours: 'Lunes a viernes 8:00 a. m. a 5:00 p. m.',
};

const ANSWER_TEXT = 'Catia queda en la Av. Sucre.';
// Catia is named, so code appends its map link: the model never writes it.
const SENT_TEXT = `${ANSWER_TEXT}\n\n📍 Catia: https://maps.app.goo.gl/x`;
// The test clock starts at 16:01 in Venezuela.
const INTRO =
  'Buenas tardes, te responde el asistente virtual de Saba Transporte 🤖.';
/** The first reply since the chat (re)opened carries the introduction. */
const first = (text: string): string => `${INTRO}\n\n${text}`;
// With the 🤖 the 📍 goes: one emoji per message.
const FIRST_SENT_TEXT = first(
  `${ANSWER_TEXT}\n\nCatia: https://maps.app.goo.gl/x`
);
const REPLY: ModelReply = {
  kind: 'answer',
  text: ANSWER_TEXT,
  model: 'claude-sonnet-5-5',
  usage: {
    inputTokens: 40,
    outputTokens: 20,
    cacheReadTokens: 900,
    cacheWriteTokens: 0,
  },
};

const sendText = vi.fn<(to: string, body: string) => Promise<string>>();
const sendInteractive =
  vi.fn<(to: string, message: InteractiveMessage) => Promise<string>>();
const sendTypingIndicator = vi.fn<(wamid: string) => Promise<void>>();
const reply = vi.fn<AssistantModelPort['reply']>();
const currentStores = vi.fn<() => Promise<StoresSnapshot>>();
const searchProducts = vi.fn<(query: string) => Promise<Product[]>>();
const stockBrands = vi.fn<() => Promise<string[]>>();
const stockMotos =
  vi.fn<(filter: { brand?: string }) => Promise<CatalogMoto[]>>();

const BERA: Product = {
  id: 'p-1',
  name: 'Moto Bera SBR 150',
  model: 'SBR 150',
  brand: 'Bera',
  categories: ['Motos'],
  inStock: true,
};

/** The model asks for a search first, then decides with `then`. */
function searchThen(query: string, then: ModelReply): void {
  reply
    .mockResolvedValueOnce({
      ...REPLY,
      kind: 'search_products',
      callId: 'toolu_1',
      query,
    })
    .mockResolvedValueOnce(then);
}

function customerMessage(
  wamid: string,
  message: Record<string, unknown>
): unknown {
  return {
    messaging_product: 'whatsapp',
    contacts: [{ wa_id: '584140000001', profile: { name: 'Cliente' } }],
    messages: [
      {
        id: wamid,
        from: '584140000001',
        timestamp: String(CUSTOMER_SENT_AT),
        ...message,
      },
    ],
  };
}

/** The customer taps a button of a message the assistant sent. */
const tapMessage = (
  id: string,
  title: string,
  wamid = 'wamid.TAP',
  secondsLater = 0
) =>
  customerMessage(wamid, {
    type: 'interactive',
    interactive: { type: 'button_reply', button_reply: { id, title } },
    timestamp: String(CUSTOMER_SENT_AT + secondsLater),
  });

const textMessage = (body: string, wamid = 'wamid.IN1', secondsLater = 0) =>
  customerMessage(wamid, {
    type: 'text',
    text: { body },
    timestamp: String(CUSTOMER_SENT_AT + secondsLater),
  });

describe('assistant turn (webhook → wait → model → WhatsApp)', () => {
  let app: INestApplication;
  let processEvent: ProcessWebhookEventPort;
  let events: WebhookEventRepositoryPort;
  let replyToDue: ReplyToDueChatsPort;

  /** Messages in the queue, waiting or being answered. */
  async function queued(): Promise<number> {
    const rows = await getTestDb().select().from(assistantPendingReplies);
    return rows.reduce(
      (total, row) => total + row.messageIds.length + row.claimedIds.length,
      0
    );
  }

  /** The webhook arrives and the message joins the chat's batch (if it should). */
  async function deliver(payload: unknown): Promise<void> {
    const before = await queued();
    const [eventId] = await events.save([{ field: 'messages', payload }]);
    if (!eventId) throw new Error('no se guardó el evento');
    await processEvent.execute(eventId);
    // Queued off the event bus, with the clock as it is now; nothing is
    // queued when the message is not for the assistant.
    await vi
      .waitFor(
        async () => {
          if ((await queued()) === before) {
            throw new Error('todavía no está en la cola');
          }
        },
        { timeout: 300 }
      )
      .catch(() => undefined);
  }

  /** The sweep, `seconds` after now (the timer is off in this test). */
  async function sweepAfter(seconds: number): Promise<number> {
    now = new Date(now.getTime() + seconds * 1000);
    return replyToDue.execute();
  }

  /** A message, and the assistant's turn once the longest wait is over. */
  async function receive(payload: unknown): Promise<void> {
    await deliver(payload);
    await sweepAfter(31);
  }

  async function turnOn(): Promise<void> {
    await getTestDb().insert(assistantSettings).values({ enabled: true });
  }

  /** The handler runs off the event bus: wait until the turn left its row. */
  async function waitForRun() {
    return vi.waitFor(async () => {
      const [run] = await getTestDb().select().from(assistantRuns);
      if (!run) throw new Error('todavía no hay turno');
      return run;
    });
  }

  /** A fresh API process against the same database. */
  async function startApp(): Promise<void> {
    const moduleRef = await Test.createTestingModule({
      imports: [
        LoggingModule,
        ErrorsModule,
        DrizzleModule,
        BusModule,
        WhatsAppModule,
        AssistantModule,
      ],
    })
      .overrideProvider(WHATSAPP_TOKENS.WhatsAppCloud)
      .useValue({
        sendText,
        sendInteractive,
        downloadMedia: vi.fn(),
        sendTypingIndicator,
      })
      .overrideProvider(WHATSAPP_TOKENS.Clock)
      .useValue({ now: () => now })
      .overrideProvider(ASSISTANT_TOKENS.Clock)
      .useValue({ now: () => now })
      .overrideProvider(ASSISTANT_TOKENS.Random)
      .useValue({ next: () => random })
      .overrideProvider(ASSISTANT_TOKENS.Model)
      .useValue({ reply })
      .overrideProvider(ASSISTANT_TOKENS.Products)
      .useValue({ search: searchProducts, stockBrands, stockMotos })
      .overrideProvider(ASSISTANT_TOKENS.Stores)
      .useValue({ current: currentStores })
      // The test moves the clock and sweeps by hand.
      .overrideProvider(AssistantReplySweeper)
      .useValue({})
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
    processEvent = app.get(WHATSAPP_TOKENS.ProcessWebhookEvent);
    events = app.get(WHATSAPP_TOKENS.WebhookEventRepository);
    replyToDue = app.get(ASSISTANT_TOKENS.ReplyToDueChats);
  }

  beforeAll(startApp);

  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });

  beforeEach(async () => {
    await resetDatabase();
    now = new Date((CUSTOMER_SENT_AT + 60) * 1000);
    random = 0;
    let sent = 0;
    sendText.mockReset().mockImplementation(async () => `wamid.OUT${++sent}`);
    sendInteractive
      .mockReset()
      .mockImplementation(async () => `wamid.OUT${++sent}`);
    sendTypingIndicator.mockReset().mockResolvedValue(undefined);
    reply.mockReset().mockResolvedValue(REPLY);
    searchProducts.mockReset().mockResolvedValue([BERA]);
    stockBrands.mockReset().mockResolvedValue(['Bera', 'Empire']);
    stockMotos.mockReset().mockResolvedValue([]);
    currentStores
      .mockReset()
      .mockResolvedValue({ stores: [CATIA], misconfigured: false });
  });

  it('answers with the stores in the instructions, adds the map link of the store it names and records the turn', async () => {
    await turnOn();

    await receive(textMessage('¿Dónde queda la tienda de Catia?'));
    const run = await waitForRun();

    const [input] = reply.mock.calls[0] ?? [];
    expect(input?.instructions).toContain('asistente virtual de Saba');
    expect(input?.instructions).toContain('Catia');
    expect(input?.instructions).toContain('Av. Sucre');
    expect(input?.instructions).not.toContain('https://maps.app.goo.gl/x');
    expect(input?.turns).toEqual([
      { role: 'user', content: '¿Dónde queda la tienda de Catia?' },
    ]);

    expect(sendText).toHaveBeenCalledTimes(1);
    expect(sendText).toHaveBeenCalledWith('584140000001', FIRST_SENT_TEXT);

    const sent = await getTestDb()
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.source, 'assistant'));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ body: FIRST_SENT_TEXT, sentBy: null });

    const [inbound] = await getTestDb()
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.source, 'customer'));
    expect(run).toMatchObject({
      conversationId: inbound?.conversationId,
      inboundMessageIds: [inbound?.id],
      sentMessageId: sent[0]?.id,
      outcome: 'answered',
      model: 'claude-sonnet-5-5',
      inputTokens: 40,
      outputTokens: 20,
      cacheReadTokens: 900,
      cacheWriteTokens: 0,
    });
    expect(run.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('answers several messages that arrive together with a single reply', async () => {
    await turnOn();

    await receive({
      messaging_product: 'whatsapp',
      contacts: [{ wa_id: '584140000001', profile: { name: 'Cliente' } }],
      messages: [
        {
          id: 'wamid.A',
          from: '584140000001',
          timestamp: String(CUSTOMER_SENT_AT),
          type: 'text',
          text: { body: 'hola' },
        },
        {
          id: 'wamid.B',
          from: '584140000001',
          timestamp: String(CUSTOMER_SENT_AT + 1),
          type: 'text',
          text: { body: '¿dónde queda Catia?' },
        },
      ],
    });
    await waitForRun();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(sendText).toHaveBeenCalledTimes(1);
    expect(reply.mock.calls[0]?.[0].turns).toEqual([
      { role: 'user', content: 'hola\n¿dónde queda Catia?' },
    ]);
    expect(await getTestDb().select().from(assistantRuns)).toHaveLength(1);
  });

  it('switched off, everything works as today: nothing is sent or recorded', async () => {
    await receive(textMessage('una consulta'));

    // The inbound message is saved as always.
    const saved = await getTestDb().select().from(whatsappMessages);
    expect(saved).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reply).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
    expect(await getTestDb().select().from(assistantRuns)).toEqual([]);
  });

  it('reads the switch on every turn', async () => {
    await receive(textMessage('una consulta', 'wamid.A'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reply).not.toHaveBeenCalled();

    await turnOn();
    await receive(textMessage('¿y ahora?', 'wamid.B'));
    await waitForRun();
    expect(reply).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])(
    'answers a turn with simple replies %s read from the settings',
    async (simpleReplies) => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, simpleReplies });

      await receive(textMessage('¿Dónde queda la tienda de Catia?'));
      const run = await waitForRun();

      const [input] = reply.mock.calls[0] ?? [];
      expect(input?.simpleReplies).toBe(simpleReplies);
      expect(input?.instructions.includes('en 1 o 2 frases')).toBe(
        simpleReplies
      );
      expect(sendText).toHaveBeenCalledWith('584140000001', FIRST_SENT_TEXT);
      expect(run).toMatchObject({ outcome: 'answered' });
    }
  );

  it('starts with simple replies on', async () => {
    await turnOn();

    await receive(textMessage('una consulta'));
    await waitForRun();

    expect(reply.mock.calls[0]?.[0].simpleReplies).toBe(true);
  });

  it('answers without store data when Saba never answered, with the instructions saying so', async () => {
    await turnOn();
    currentStores.mockResolvedValue({ stores: null, misconfigured: false });

    await receive(textMessage('¿Dónde queda Catia?'));
    await waitForRun();

    const [input] = reply.mock.calls[0] ?? [];
    expect(input?.instructions).toContain('No tienes datos de sedes');
  });

  async function conversation() {
    const [row] = await getTestDb().select().from(whatsappConversations);
    if (!row) throw new Error('sin conversación');
    return row;
  }

  /** The notice went out, the chat is marked for a person and the run says why. */
  async function expectHandoff(reason: HandoffReason) {
    const run = await waitForRun();
    expect(sendText).toHaveBeenCalledWith(
      '584140000001',
      first(handoffNotice(reason))
    );
    expect(await conversation()).toMatchObject({
      handoffReason: reason,
      assignedTo: null,
    });
    expect((await conversation()).handoffRequestedAt).not.toBeNull();
    expect(run).toMatchObject({ outcome: 'handoff', reason });
    return run;
  }

  // data_not_found has its own paths: a moto gets asked about, a store gets the list.
  it.each(['out_of_scope', 'customer_requested', 'out_of_stock'] as const)(
    'hands over when the model chooses %s',
    async (reason) => {
      await turnOn();
      reply.mockResolvedValue({ ...REPLY, kind: 'handoff', reason });

      await receive(textMessage('¿cuánto cuesta la moto?'));

      await expectHandoff(reason);
    }
  );

  describe('the introduction', () => {
    it('greets by the first name of the WhatsApp profile, and only there; the model never gets it', async () => {
      const fromMaria = (payload: unknown): unknown => ({
        ...(payload as Record<string, unknown>),
        contacts: [
          { wa_id: '584140000001', profile: { name: 'María José 🌸' } },
        ],
      });
      await turnOn();
      await receive(fromMaria(textMessage('¿dónde queda Catia?', 'wamid.A')));
      await waitForRun();

      await receive(fromMaria(textMessage('¿y Catia?', 'wamid.B', 100)));

      await vi.waitFor(() => expect(sendText).toHaveBeenCalledTimes(2));
      expect(sendText.mock.calls.map(([, body]) => body)).toEqual([
        `Buenas tardes, María, te responde el asistente virtual de Saba Transporte 🤖.\n\n${ANSWER_TEXT}\n\nCatia: https://maps.app.goo.gl/x`,
        SENT_TEXT,
      ]);
      const sentToModel = JSON.stringify(reply.mock.calls);
      expect(sentToModel).not.toMatch(/María|José/);
    });

    it('goes only on the first reply since the chat opened', async () => {
      await turnOn();
      await receive(textMessage('¿dónde queda Catia?', 'wamid.A'));
      await waitForRun();

      await receive(textMessage('¿y Catia?', 'wamid.B', 100));

      await vi.waitFor(() => expect(sendText).toHaveBeenCalledTimes(2));
      expect(sendText.mock.calls.map(([, body]) => body)).toEqual([
        FIRST_SENT_TEXT,
        SENT_TEXT,
      ]);
    });

    it('comes back once the customer writes in a resolved chat', async () => {
      await turnOn();
      await receive(textMessage('¿dónde queda Catia?', 'wamid.A'));
      await waitForRun();
      await getTestDb()
        .update(whatsappConversations)
        .set({ status: 'resolved' });

      await receive(textMessage('¿y Catia?', 'wamid.B', 600));

      await vi.waitFor(() => expect(sendText).toHaveBeenCalledTimes(2));
      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        FIRST_SENT_TEXT
      );
    });
  });

  it('later in the chat, answers a batch that is only a closing with the fixed text', async () => {
    await turnOn();
    await receive(textMessage('¿dónde queda Catia?', 'wamid.A'));
    await waitForRun();
    reply.mockResolvedValueOnce({ ...REPLY, kind: 'fixed', reply: 'closing' });

    await receive(textMessage('gracias', 'wamid.B', 100));

    await vi.waitFor(async () =>
      expect(await getTestDb().select().from(assistantRuns)).toHaveLength(2)
    );
    expect(sendText).toHaveBeenLastCalledWith('584140000001', CLOSING_REPLY);
    const runs = await getTestDb().select().from(assistantRuns);
    expect(runs).toContainEqual(
      expect.objectContaining({ outcome: 'answered', reason: 'closing' })
    );
    expect((await conversation()).handoffRequestedAt).toBeNull();
  });

  describe('the welcome', () => {
    const WELCOMES = variantsOf('welcome');
    const welcome = (body: string): InteractiveMessage => ({
      kind: 'buttons',
      body,
      buttons: [...WELCOME_OPTIONS],
    });

    async function runs() {
      return getTestDb()
        .select()
        .from(assistantRuns)
        .orderBy(assistantRuns.createdAt);
    }

    it.each([
      [['hola']],
      [['holaaa 👋']],
      [['hola', 'info']],
      [['Hola, quiero más información']],
    ])(
      'answers %o once with the introduction, the body and the buttons, without the model',
      async (bodies) => {
        await turnOn();

        await receive({
          messaging_product: 'whatsapp',
          contacts: [{ wa_id: '584140000001', profile: { name: 'Cliente' } }],
          messages: bodies.map((body, i) => ({
            id: `wamid.${i}`,
            from: '584140000001',
            timestamp: String(CUSTOMER_SENT_AT + i),
            type: 'text',
            text: { body },
          })),
        });
        const run = await waitForRun();

        expect(reply).not.toHaveBeenCalled();
        expect(sendText).not.toHaveBeenCalled();
        expect(sendInteractive).toHaveBeenCalledTimes(1);
        expect(sendInteractive).toHaveBeenCalledWith(
          '584140000001',
          welcome(first(WELCOMES[0] ?? ''))
        );
        expect(run).toMatchObject({
          outcome: 'answered',
          reason: 'greeting',
          fixedText: 'welcome',
          fixedTextVariant: 1,
          decidedBy: 'list',
          fellBackToText: false,
          model: null,
        });
        const [sent] = await getTestDb()
          .select()
          .from(whatsappMessages)
          .where(eq(whatsappMessages.source, 'assistant'));
        expect(sent).toMatchObject({
          id: run.sentMessageId,
          type: 'interactive',
          body: first(WELCOMES[0] ?? ''),
          options: ['Productos', 'Sedes y horarios', 'Hablar con asesor'],
        });
      }
    );

    it('sends it when the model marks the batch greeting_only', async () => {
      await turnOn();
      reply.mockResolvedValueOnce({
        ...REPLY,
        kind: 'fixed',
        reply: 'greeting',
      });

      await receive(textMessage('buenas, me pueden ayudar con algo'));
      const run = await waitForRun();

      expect(reply).toHaveBeenCalledTimes(1);
      expect(sendInteractive).toHaveBeenCalledWith(
        '584140000001',
        welcome(first(WELCOMES[0] ?? ''))
      );
      expect(run).toMatchObject({
        reason: 'greeting',
        decidedBy: 'model',
        model: 'claude-sonnet-5-5',
      });
    });

    it('answers the question when a greeting comes with one', async () => {
      await turnOn();

      await receive(textMessage('hola, ¿dónde queda Catia?'));
      await waitForRun();

      expect(reply).toHaveBeenCalledTimes(1);
      expect(sendInteractive).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenCalledWith('584140000001', FIRST_SENT_TEXT);
    });

    it('goes without the introduction later, and never repeats the last body of the chat', async () => {
      await turnOn();
      await receive(textMessage('hola', 'wamid.A'));
      await vi.waitFor(async () => expect(await runs()).toHaveLength(1));

      await receive(textMessage('holaa', 'wamid.B', 100));
      await vi.waitFor(async () => expect(await runs()).toHaveLength(2));

      expect(sendInteractive.mock.calls.map(([, message]) => message)).toEqual([
        welcome(first(WELCOMES[0] ?? '')),
        welcome(WELCOMES[1] ?? ''),
      ]);
      expect(
        (await runs()).map(({ fixedTextVariant }) => fixedTextVariant)
      ).toEqual([1, 2]);
    });

    describe('with the advisor button off', () => {
      async function turnOnWithoutAdvisorButton(): Promise<void> {
        await getTestDb()
          .insert(assistantSettings)
          .values({ enabled: true, advisorButton: false });
      }

      it('sends two buttons, without "Hablar con asesor"', async () => {
        await turnOnWithoutAdvisorButton();

        await receive(textMessage('hola'));
        const run = await waitForRun();

        expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
          kind: 'buttons',
          body: first(WELCOMES[0] ?? ''),
          buttons: [...welcomeOptions(false)],
        });
        expect(run).toMatchObject({ outcome: 'answered', reason: 'greeting' });
        const [sent] = await getTestDb()
          .select()
          .from(whatsappMessages)
          .where(eq(whatsappMessages.source, 'assistant'));
        expect(sent?.options).toEqual(['Productos', 'Sedes y horarios']);
      });

      it('falls back to a line of options without "Hablar con asesor"', async () => {
        await turnOnWithoutAdvisorButton();
        sendInteractive.mockRejectedValueOnce(
          new MetaSendError(131009, 'Parameter value is not valid')
        );

        await receive(textMessage('hola'));
        await waitForRun();

        expect(sendText).toHaveBeenCalledWith(
          '584140000001',
          `${first(WELCOMES[0] ?? '')}\n\nEscríbeme *Productos* o *Sedes y horarios*`
        );
      });

      it('still hands over when the customer asks for an advisor in writing', async () => {
        await turnOnWithoutAdvisorButton();
        reply.mockResolvedValue({
          ...REPLY,
          kind: 'handoff',
          reason: 'customer_requested',
        });

        await receive(textMessage('quiero hablar con un asesor'));

        await expectHandoff('customer_requested');
      });

      it('still hands over on "Hablar con asesor" written as is, without the model', async () => {
        await turnOnWithoutAdvisorButton();

        await receive(textMessage('Hablar con asesor'));

        await expectHandoff('customer_requested');
        expect(reply).not.toHaveBeenCalled();
      });
    });

    it('goes as text with the line of options when WhatsApp rejects the buttons', async () => {
      await turnOn();
      sendInteractive.mockRejectedValueOnce(
        new MetaSendError(131009, 'Parameter value is not valid')
      );

      await receive(textMessage('hola'));
      const run = await waitForRun();

      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        welcomeAsText(first(WELCOMES[0] ?? ''), true)
      );
      expect(run).toMatchObject({
        outcome: 'answered',
        fellBackToText: true,
        decidedBy: 'list',
      });
      expect(run.errorDetail).toContain('botones rechazados');
      const sent = await getTestDb()
        .select()
        .from(whatsappMessages)
        .where(eq(whatsappMessages.source, 'assistant'))
        .orderBy(whatsappMessages.createdAt);
      expect(sent.map(({ status, type }) => [type, status])).toEqual([
        ['interactive', 'failed'],
        ['text', 'sent'],
      ]);
      expect(run.sentMessageId).toBe(sent[1]?.id);
      expect((await conversation()).handoffRequestedAt).toBeNull();
    });
  });

  describe('fixed text variations', () => {
    async function runs() {
      return getTestDb()
        .select()
        .from(assistantRuns)
        .orderBy(assistantRuns.createdAt);
    }

    it('never repeats the last closing of the chat, and starts over when it reopens', async () => {
      await turnOn();
      await receive(textMessage('¿dónde queda Catia?', 'wamid.A'));
      await waitForRun();
      reply.mockResolvedValue({ ...REPLY, kind: 'fixed', reply: 'closing' });

      await receive(textMessage('gracias', 'wamid.B', 100));
      await vi.waitFor(async () => expect(await runs()).toHaveLength(2));
      await receive(textMessage('mil gracias', 'wamid.C', 200));
      await vi.waitFor(async () => expect(await runs()).toHaveLength(3));

      await getTestDb()
        .update(whatsappConversations)
        .set({ status: 'resolved' });
      // At 0.5 a fresh count gives 2, the one it got last before reopening;
      // without the reset 2 would be excluded and 3 would go out.
      random = 0.5;
      await receive(textMessage('gracias otra vez', 'wamid.D', 600));
      await vi.waitFor(async () => expect(await runs()).toHaveLength(4));

      expect(sendText.mock.calls.map(([, body]) => body).slice(1)).toEqual([
        CLOSINGS[0],
        CLOSINGS[1],
        first(CLOSINGS[1] ?? ''),
      ]);
      expect(
        (await runs()).map(({ fixedText, fixedTextVariant }) => [
          fixedText,
          fixedTextVariant,
        ])
      ).toEqual([
        [null, null],
        ['closing', 1],
        ['closing', 2],
        ['closing', 2],
      ]);
    });

    it('recognizes any handoff notice: the model never reads what came before it', async () => {
      await turnOn();
      random = 0.99;
      reply.mockResolvedValueOnce({
        ...REPLY,
        kind: 'handoff',
        reason: 'customer_requested',
      });
      await receive(textMessage('quiero un asesor', 'wamid.A'));
      await waitForRun();
      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        first(HANDOFF_NOTICES[1] ?? '')
      );
      expect(await runs()).toEqual([
        expect.objectContaining({
          fixedText: 'handoff_notice',
          fixedTextVariant: 2,
        }),
      ]);

      await getTestDb()
        .update(whatsappConversations)
        .set({ status: 'resolved', handoffRequestedAt: null });
      await receive(textMessage('¿dónde queda Catia?', 'wamid.B', 600));
      await vi.waitFor(async () => expect(await runs()).toHaveLength(2));

      expect(reply.mock.calls.at(-1)?.[0].turns).toEqual([
        { role: 'user', content: '¿dónde queda Catia?' },
      ]);
    });
  });

  describe('taps', () => {
    it('hands over with customer_requested on "Hablar con asesor", without the model', async () => {
      await turnOn();

      await receive(tapMessage('welcome_advisor', 'Hablar con asesor'));
      await expectHandoff('customer_requested');

      expect(reply).not.toHaveBeenCalled();
      const [tap] = await getTestDb()
        .select()
        .from(whatsappMessages)
        .where(eq(whatsappMessages.source, 'customer'));
      expect(tap).toMatchObject({
        type: 'interactive',
        body: 'Hablar con asesor',
        replyId: 'welcome_advisor',
      });
    });

    it('takes "hablar con asesor" written as is like the tap', async () => {
      await turnOn();

      await receive(textMessage('hablar con asesor'));
      await expectHandoff('customer_requested');

      expect(reply).not.toHaveBeenCalled();
    });

    it('counts the replies to taps in the weekly summary', async () => {
      await turnOn();

      await receive(tapMessage('welcome_advisor', 'Hablar con asesor'));
      await waitForRun();

      const summary = await app
        .get<GetWeeklySummaryPort>(ASSISTANT_TOKENS.GetWeeklySummary)
        .execute();
      expect(summary).toMatchObject({ conversations: 1 });
      expect(summary.handoffsByReason.customer_requested).toBe(1);
    });

    it('stays silent on a tap while a person has the chat', async () => {
      const id = await chatStarted();
      await getTestDb()
        .update(whatsappConversations)
        .set({ assignedTo: '11111111-1111-1111-1111-111111111111' })
        .where(eq(whatsappConversations.id, id));

      await receive(
        tapMessage('welcome_advisor', 'Hablar con asesor', 'wamid.TAP', 120)
      );
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
      expect(await conversation()).toMatchObject({ handoffReason: null });
    });
  });

  describe('the stores tour', () => {
    const LIST_BODY = variantsOf('stores_list')[0] ?? '';
    const LA_GUAIRA: Store = {
      name: 'La Guaira',
      address: 'Calle Real',
      mapUrl: null,
      publicHours: null,
    };

    /** The customer taps a row of a list the assistant sent. */
    const rowTap = (id: string, title: string, wamid: string, seconds = 120) =>
      customerMessage(wamid, {
        type: 'interactive',
        interactive: { type: 'list_reply', list_reply: { id, title } },
        timestamp: String(CUSTOMER_SENT_AT + seconds),
      });

    async function waitForRuns(count: number) {
      return vi.waitFor(async () => {
        const runs = await getTestDb()
          .select()
          .from(assistantRuns)
          .orderBy(assistantRuns.createdAt);
        if (runs.length < count) throw new Error('faltan turnos');
        return runs;
      });
    }

    /** The list went out, the first reply of the chat, and the store's row was tapped. */
    async function pickFromTheList(store: Store): Promise<void> {
      await turnOn();
      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));
      await waitForRuns(1);
      await receive(rowTap(`store:${store.name}`, store.name, 'wamid.ROW'));
    }

    beforeEach(() => {
      currentStores.mockResolvedValue({
        stores: [CATIA, LA_GUAIRA],
        misconfigured: false,
      });
    });

    it('answers "Sedes y horarios" with the list of stores, without the model', async () => {
      await turnOn();

      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));
      const run = await waitForRun();

      expect(reply).not.toHaveBeenCalled();
      expect(LIST_BODY).toBe(
        'Elige una sede para ver su dirección y horario 👇'
      );
      expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
        kind: 'list',
        // With the 🤖 the 👇 goes: one emoji per message.
        body: first('Elige una sede para ver su dirección y horario'),
        button: 'Ver sedes',
        sections: [
          {
            rows: [
              { id: 'store:Catia', title: 'Catia', description: 'Av. Sucre' },
              {
                id: 'store:La Guaira',
                title: 'La Guaira',
                description: 'Calle Real',
              },
            ],
          },
        ],
      });
      expect(run).toMatchObject({
        outcome: 'answered',
        fixedText: 'stores_list',
        fixedTextVariant: 1,
        fellBackToText: false,
      });
      const [sent] = await getTestDb()
        .select()
        .from(whatsappMessages)
        .where(eq(whatsappMessages.source, 'assistant'));
      expect(sent).toMatchObject({
        type: 'interactive',
        options: ['Catia', 'La Guaira'],
      });
    });

    it('takes "sedes y horarios" written as is like the tap', async () => {
      await turnOn();

      await receive(textMessage('Sedes y Horarios'));
      await waitForRun();

      expect(reply).not.toHaveBeenCalled();
      expect(sendInteractive).toHaveBeenCalledTimes(1);
      expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
        kind: 'list',
        button: 'Ver sedes',
      });
    });

    it('answers a row with the name, address, hours and map of the store', async () => {
      await pickFromTheList(CATIA);
      const [, run] = await waitForRuns(2);

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        'Catia\nDirección: Av. Sucre\nHorario: Lunes a viernes 8:00 a. m. a 5:00 p. m.\n\n📍 Catia: https://maps.app.goo.gl/x'
      );
      expect(run).toMatchObject({ outcome: 'answered', fixedText: null });
      const [tap] = await getTestDb()
        .select()
        .from(whatsappMessages)
        .where(eq(whatsappMessages.wamid, 'wamid.ROW'));
      expect(tap).toMatchObject({ body: 'Catia', replyId: 'store:Catia' });
    });

    it('says a store has no hours instead of making them up', async () => {
      await pickFromTheList(LA_GUAIRA);
      await waitForRuns(2);

      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        'La Guaira\nDirección: Calle Real\nHorario: todavía no tengo el horario de esta sede.'
      );
    });

    it('answers a row of an old list with the store as it is now', async () => {
      await turnOn();
      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));
      await waitForRuns(1);
      currentStores.mockResolvedValue({
        stores: [{ ...CATIA, publicHours: 'Todos los días 9:00 a. m.' }],
        misconfigured: false,
      });

      await receive(rowTap('store:Catia', 'Catia', 'wamid.ROW'));
      await waitForRuns(2);

      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        expect.stringContaining('Horario: Todos los días 9:00 a. m.')
      );
    });

    it('sends the list again when the tapped store is gone', async () => {
      await turnOn();
      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));
      await waitForRuns(1);
      currentStores.mockResolvedValue({
        stores: [CATIA],
        misconfigured: false,
      });

      await receive(rowTap('store:La Guaira', 'La Guaira', 'wamid.ROW'));
      const [, run] = await waitForRuns(2);

      expect(sendInteractive).toHaveBeenCalledTimes(2);
      expect(sendInteractive.mock.calls[1]?.[1]).toMatchObject({
        kind: 'list',
        body: LIST_BODY,
        sections: [{ rows: [{ id: 'store:Catia' }] }],
      });
      expect(run).toMatchObject({ fixedText: 'stores_list' });
      expect(await conversation()).toMatchObject({ handoffReason: null });
    });

    it('carries the introduction on the first reply of the chat, without the 📍', async () => {
      await turnOn();

      await receive(rowTap('store:Catia', 'Catia', 'wamid.ROW', 0));
      await waitForRun();

      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        first(
          'Catia\nDirección: Av. Sucre\nHorario: Lunes a viernes 8:00 a. m. a 5:00 p. m.\n\nCatia: https://maps.app.goo.gl/x'
        )
      );
    });

    it('writes the stores out when WhatsApp rejects the list', async () => {
      await turnOn();
      sendInteractive.mockRejectedValueOnce(
        new MetaSendError(131009, 'Parameter value is not valid')
      );

      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));
      const run = await waitForRun();

      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        first(
          'Elige una sede para ver su dirección y horario\n\n• Catia\n• La Guaira\n\nEscríbeme el nombre de la sede que te interesa.'
        )
      );
      expect(run).toMatchObject({
        outcome: 'answered',
        fixedText: 'stores_list',
        fellBackToText: true,
      });
    });

    it('pages through more stores than a list holds with "Ver más sedes"', async () => {
      await turnOn();
      const stores = Array.from({ length: 11 }, (_, i) => ({
        ...LA_GUAIRA,
        name: `Sede ${i + 1}`,
      }));
      currentStores.mockResolvedValue({ stores, misconfigured: false });

      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));
      await waitForRuns(1);
      const rowIds = (call: number) =>
        (
          sendInteractive.mock.calls[call]?.[1] as Extract<
            InteractiveMessage,
            { kind: 'list' }
          >
        ).sections[0]?.rows.map(({ id }) => id);

      expect(rowIds(0)).toHaveLength(10);
      expect(rowIds(0)?.at(-1)).toBe('stores_page:2');

      await receive(rowTap('stores_page:2', 'Ver más sedes', 'wamid.MORE'));
      const [, run] = await waitForRuns(2);

      expect(reply).not.toHaveBeenCalled();
      expect(rowIds(1)).toEqual(['store:Sede 10', 'store:Sede 11']);
      expect(run).toMatchObject({ fixedText: 'stores_list' });
    });

    it('hands over with data_not_found when there are no stores to show', async () => {
      await turnOn();
      currentStores.mockResolvedValue({ stores: null, misconfigured: false });

      await receive(tapMessage('welcome_stores', 'Sedes y horarios'));

      await expectHandoff('data_not_found');
      expect(reply).not.toHaveBeenCalled();
    });

    it('stays silent on a row while a person has the chat', async () => {
      const id = await chatStarted();
      await getTestDb()
        .update(whatsappConversations)
        .set({ assignedTo: '11111111-1111-1111-1111-111111111111' })
        .where(eq(whatsappConversations.id, id));

      await receive(rowTap('store:Catia', 'Catia', 'wamid.ROW'));
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(sendText).not.toHaveBeenCalled();
      expect(sendInteractive).not.toHaveBeenCalled();
    });
  });

  describe('the catalog tour', () => {
    const BRANDS_BODY = variantsOf('brands_list')[0] ?? '';
    const SBR: CatalogMoto = {
      id: 'm-1',
      name: 'Bera SBR 250',
      model: 'SBR 250',
      brand: 'Bera',
      categories: ['Deportiva'],
    };
    const COBRA: CatalogMoto = {
      id: 'm-2',
      name: 'Bera Cobra 150',
      model: '150',
      brand: 'Bera',
      categories: ['Urbana'],
    };
    const SBR_DETAIL =
      'La Bera SBR 250 (250 CC, Deportiva) está disponible ✅\n\nMira fotos, precios y financiamiento aquí: https://sabatransporte.com/product/m-1';

    const rowTap = (id: string, title: string, wamid: string, seconds = 120) =>
      customerMessage(wamid, {
        type: 'interactive',
        interactive: { type: 'list_reply', list_reply: { id, title } },
        timestamp: String(CUSTOMER_SENT_AT + seconds),
      });

    async function waitForRuns(count: number) {
      return vi.waitFor(async () => {
        const runs = await getTestDb()
          .select()
          .from(assistantRuns)
          .orderBy(assistantRuns.createdAt);
        if (runs.length < count) throw new Error('faltan turnos');
        return runs;
      });
    }

    /** "Productos" was answered with the brands, the first reply of the chat. */
    async function brandsShown(): Promise<void> {
      await turnOn();
      await receive(tapMessage('welcome_products', 'Productos'));
      await waitForRuns(1);
    }

    beforeEach(() => {
      stockMotos.mockResolvedValue([SBR, COBRA]);
    });

    it('answers "Productos" with the brands with stock, without the model', async () => {
      await turnOn();

      await receive(tapMessage('welcome_products', 'Productos'));
      const run = await waitForRun();

      expect(reply).not.toHaveBeenCalled();
      expect(BRANDS_BODY).toBe(
        'Estas son las marcas que tenemos disponibles. Elige una para ver sus motos 👇'
      );
      expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
        kind: 'list',
        // With the 🤖 the 👇 goes: one emoji per message.
        body: first(
          'Estas son las marcas que tenemos disponibles. Elige una para ver sus motos'
        ),
        button: 'Ver marcas',
        sections: [
          {
            rows: [
              { id: 'brand:Bera', title: 'Bera' },
              { id: 'brand:Empire', title: 'Empire' },
            ],
          },
        ],
      });
      expect(run).toMatchObject({
        outcome: 'answered',
        reason: null,
        fixedText: 'brands_list',
        fixedTextVariant: 1,
        model: null,
      });
      expect(await conversation()).toMatchObject({ handoffReason: null });
    });

    it('takes "productos" written as is like the tap', async () => {
      await turnOn();

      await receive(textMessage('productos'));
      await waitForRun();

      expect(reply).not.toHaveBeenCalled();
      expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
        kind: 'list',
        button: 'Ver marcas',
      });
    });

    it('answers a brand with its motos with stock, their displacement and category', async () => {
      await brandsShown();

      await receive(rowTap('brand:Bera', 'Bera', 'wamid.ROW'));
      const [, run] = await waitForRuns(2);

      expect(reply).not.toHaveBeenCalled();
      expect(stockMotos).toHaveBeenCalledWith({ brand: 'Bera' });
      expect(sendInteractive).toHaveBeenLastCalledWith('584140000001', {
        kind: 'list',
        body: 'Motos Bera disponibles:',
        button: 'Ver motos',
        sections: [
          {
            rows: [
              {
                id: 'moto:m-1',
                title: 'Bera SBR 250',
                description: '250 CC · Deportiva',
              },
              {
                id: 'moto:m-2',
                title: 'Bera Cobra 150',
                description: '150 CC · Urbana',
              },
            ],
          },
        ],
      });
      expect(run).toMatchObject({ outcome: 'answered', fixedText: null });
    });

    it('answers a moto with the available text and the link to its page', async () => {
      await brandsShown();

      await receive(rowTap('moto:m-1', 'Bera SBR 250', 'wamid.ROW'));
      const [, run] = await waitForRuns(2);

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenLastCalledWith('584140000001', SBR_DETAIL);
      expect(run).toMatchObject({ outcome: 'answered', fixedText: null });
    });

    it('carries the introduction on the first reply of the chat, without the ✅', async () => {
      await turnOn();

      await receive(rowTap('moto:m-1', 'Bera SBR 250', 'wamid.ROW', 0));
      await waitForRun();

      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        first(
          'La Bera SBR 250 (250 CC, Deportiva) está disponible\n\nMira fotos, precios y financiamiento aquí: https://sabatransporte.com/product/m-1'
        )
      );
    });

    it('carries the introduction on a list of motos that is the first reply of the chat', async () => {
      await turnOn();

      await receive(rowTap('brand:Bera', 'Bera', 'wamid.ROW', 0));
      await waitForRun();

      expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
        body: first('Motos Bera disponibles:'),
      });
    });

    it('answers a row of an old list with the moto as it is now', async () => {
      await brandsShown();
      stockMotos.mockResolvedValue([{ ...SBR, categories: ['Pista'] }]);

      await receive(rowTap('moto:m-1', 'Bera SBR 250', 'wamid.ROW'));
      await waitForRuns(2);

      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        expect.stringContaining('(250 CC, Pista)')
      );
    });

    it('hands over with out_of_stock when the tapped moto has no stock any more', async () => {
      await brandsShown();
      stockMotos.mockResolvedValue([COBRA]);

      await receive(rowTap('moto:m-1', 'Bera SBR 250', 'wamid.ROW'));
      const [, run] = await waitForRuns(2);

      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        handoffNotice('out_of_stock')
      );
      expect(run).toMatchObject({ outcome: 'handoff', reason: 'out_of_stock' });
      expect(await conversation()).toMatchObject({
        handoffReason: 'out_of_stock',
      });
    });

    it('sends the brands again when the tapped brand has no stock any more', async () => {
      await brandsShown();
      stockMotos.mockResolvedValue([]);
      stockBrands.mockResolvedValue(['Empire']);

      await receive(rowTap('brand:Bera', 'Bera', 'wamid.ROW'));
      const [, run] = await waitForRuns(2);

      expect(sendInteractive).toHaveBeenLastCalledWith(
        '584140000001',
        expect.objectContaining({
          body: BRANDS_BODY,
          sections: [{ rows: [{ id: 'brand:Empire', title: 'Empire' }] }],
        })
      );
      expect(run).toMatchObject({ fixedText: 'brands_list' });
    });

    it('hands over with out_of_stock when no brand has stock', async () => {
      await turnOn();
      stockBrands.mockResolvedValue([]);

      await receive(tapMessage('welcome_products', 'Productos'));

      await expectHandoff('out_of_stock');
      expect(reply).not.toHaveBeenCalled();
    });

    it('hands over with error when Saba does not answer', async () => {
      await turnOn();
      stockBrands.mockRejectedValue(
        new CatalogUnavailableError(false, 'Saba respondió 503')
      );

      await receive(tapMessage('welcome_products', 'Productos'));

      const run = await expectHandoff('error');
      expect(run.errorDetail).toContain('Saba respondió 503');
    });

    it('writes the brands out when WhatsApp rejects the list', async () => {
      await turnOn();
      sendInteractive.mockRejectedValueOnce(
        new MetaSendError(131009, 'Parameter value is not valid')
      );

      await receive(tapMessage('welcome_products', 'Productos'));
      const run = await waitForRun();

      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        first(
          'Estas son las marcas que tenemos disponibles. Elige una para ver sus motos\n\n• Bera\n• Empire\n\nEscríbeme la marca que te interesa.'
        )
      );
      expect(run).toMatchObject({
        fixedText: 'brands_list',
        fellBackToText: true,
      });
    });

    it('shows the brands when the model asks for show_catalog, billing its call', async () => {
      await turnOn();
      reply.mockResolvedValue({ ...REPLY, kind: 'show_catalog' });

      await receive(textMessage('¿Qué motos tienen?'));
      const run = await waitForRun();

      expect(reply).toHaveBeenCalledTimes(1);
      expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
        kind: 'list',
        button: 'Ver marcas',
      });
      expect(run).toMatchObject({
        outcome: 'answered',
        fixedText: 'brands_list',
        model: 'claude-sonnet-5-5',
      });
    });
    describe('a brand the customer names (show_brand)', () => {
      it('shows the motos with stock of the brand, matched without case or accents, billing the call', async () => {
        await turnOn();
        reply.mockResolvedValue({
          ...REPLY,
          kind: 'show_brand',
          brand: 'BÉRA',
        });

        await receive(textMessage('Buenas, más información de las Bera'));
        const run = await waitForRun();

        expect(reply).toHaveBeenCalledTimes(1);
        expect(searchProducts).not.toHaveBeenCalled();
        expect(stockMotos).toHaveBeenCalledWith({ brand: 'Bera' });
        expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
          kind: 'list',
          body: first('Motos Bera disponibles:'),
          button: 'Ver motos',
        });
        expect(run).toMatchObject({
          outcome: 'answered',
          reason: null,
          model: 'claude-sonnet-5-5',
        });
      });

      it('shows the brands with stock when the named brand is unknown', async () => {
        await turnOn();
        reply.mockResolvedValue({
          ...REPLY,
          kind: 'show_brand',
          brand: 'Vento',
        });

        await receive(textMessage('¿Tienen motos Vento?'));
        const run = await waitForRun();

        expect(stockMotos).not.toHaveBeenCalled();
        expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
          kind: 'list',
          button: 'Ver marcas',
        });
        expect(run).toMatchObject({
          outcome: 'answered',
          fixedText: 'brands_list',
        });
      });

      it('shows the brands with stock when the named brand has no motos left', async () => {
        await turnOn();
        reply.mockResolvedValue({
          ...REPLY,
          kind: 'show_brand',
          brand: 'Empire',
        });
        stockMotos.mockResolvedValue([]);

        await receive(textMessage('¿Tienen motos Empire?'));
        const run = await waitForRun();

        expect(stockMotos).toHaveBeenCalledWith({ brand: 'Empire' });
        expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
          kind: 'list',
          button: 'Ver marcas',
        });
        expect(run).toMatchObject({ fixedText: 'brands_list' });
      });

      it('hands over with out of stock when nothing in the catalog has stock', async () => {
        await turnOn();
        reply.mockResolvedValue({
          ...REPLY,
          kind: 'show_brand',
          brand: 'Bera',
        });
        stockBrands.mockResolvedValue([]);

        await receive(textMessage('Más información de las Bera'));

        await expectHandoff('out_of_stock');
      });

      it('hands over with error when Saba does not answer', async () => {
        await turnOn();
        reply.mockResolvedValue({
          ...REPLY,
          kind: 'show_brand',
          brand: 'Bera',
        });
        stockBrands.mockRejectedValue(
          new CatalogUnavailableError(false, 'Saba respondió 503')
        );

        await receive(textMessage('Más información de las Bera'));

        const run = await expectHandoff('error');
        expect(run.errorDetail).toContain('Saba respondió 503');
      });
    });
  });

  describe('similar motos when one has no stock', () => {
    const COBRA_200: Product = {
      id: 'p-cobra',
      name: 'Bera Cobra 200',
      model: 'Cobra 200',
      brand: 'Bera',
      categories: ['Deportivas'],
      inStock: false,
    };
    const TORNADO: CatalogMoto = {
      id: 'm-5',
      name: 'Vento Tornado 250',
      model: 'Tornado 250',
      brand: 'Vento',
      categories: ['Deportivas'],
    };
    const SBR_200: CatalogMoto = {
      id: 'm-6',
      name: 'Bera SBR 200',
      model: 'SBR 200',
      brand: 'Bera',
      categories: ['Deportivas'],
    };
    const SIMILAR_TEXT =
      'Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te muestro otras parecidas que sí están disponibles.';
    const NO_SIMILAR_TEXT =
      'Ese modelo sí lo manejamos, pero ahora no tenemos stock, ni de otras parecidas. Puedes ver lo que tenemos disponible o hablar con un asesor.';
    const OUT_OF_STOCK: ModelReply = {
      ...REPLY,
      kind: 'handoff',
      reason: 'out_of_stock',
      product: 'Bera Cobra 200',
    };

    async function runsSoFar(count: number) {
      return vi.waitFor(async () => {
        const runs = await getTestDb()
          .select()
          .from(assistantRuns)
          .orderBy(assistantRuns.createdAt);
        if (runs.length < count) throw new Error('faltan turnos');
        return runs;
      });
    }

    /** The customer asks for the Cobra 200 and the model finds it without stock. */
    async function askForTheCobra(wamid = 'wamid.IN1', seconds = 0) {
      searchThen('bera cobra 200', OUT_OF_STOCK);
      await receive(textMessage('¿tienen la cobra 200?', wamid, seconds));
    }

    beforeEach(() => {
      searchProducts.mockResolvedValue([COBRA_200]);
      stockMotos.mockResolvedValue([TORNADO, SBR_200]);
    });

    it('offers up to 3 similar motos of its category instead of handing over', async () => {
      await turnOn();

      await askForTheCobra();
      const run = await waitForRun();

      expect(stockMotos).toHaveBeenCalledWith({ category: 'Deportivas' });
      expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
        kind: 'list',
        body: first(SIMILAR_TEXT),
        button: 'Ver opciones',
        sections: [
          {
            title: 'Parecidas',
            rows: [
              {
                id: 'moto:m-6',
                title: 'Bera SBR 200',
                description: '200 CC · Deportivas',
              },
              {
                id: 'moto:m-5',
                title: 'Vento Tornado 250',
                description: '250 CC · Deportivas',
              },
            ],
          },
          {
            title: 'Otras opciones',
            rows: [
              { id: 'brands_page:1', title: 'Ver todas las marcas' },
              { id: 'out_of_stock_advisor', title: 'Hablar con asesor' },
            ],
          },
        ],
      });
      expect(run).toMatchObject({
        outcome: 'answered',
        reason: null,
        fixedText: 'similar_motos',
        outOfStockProduct: 'Bera Cobra 200',
        model: 'claude-sonnet-5-5',
      });
      expect(await conversation()).toMatchObject({
        handoffReason: null,
        handoffRequestedAt: null,
      });
    });

    it('offers every brand and a person when its category has no other stock', async () => {
      await turnOn();
      stockMotos.mockResolvedValue([]);

      await askForTheCobra();
      const run = await waitForRun();

      expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
        kind: 'buttons',
        body: first(NO_SIMILAR_TEXT),
        buttons: [
          { id: 'brands_page:1', title: 'Ver marcas' },
          { id: 'out_of_stock_advisor', title: 'Hablar con asesor' },
        ],
      });
      expect(run).toMatchObject({
        outcome: 'answered',
        fixedText: 'no_similar_motos',
      });
      expect(await conversation()).toMatchObject({ handoffReason: null });
    });

    describe('with the advisor button off', () => {
      async function turnOnWithoutAdvisorButton(): Promise<void> {
        await getTestDb()
          .insert(assistantSettings)
          .values({ enabled: true, advisorButton: false });
      }

      it('leaves "Hablar con asesor" out of the list', async () => {
        await turnOnWithoutAdvisorButton();

        await askForTheCobra();
        await waitForRun();

        const list = sendInteractive.mock.calls[0]?.[1];
        expect(list).toMatchObject({ kind: 'list' });
        expect(list?.kind === 'list' && list.sections[1]?.rows).toEqual([
          { id: 'brands_page:1', title: 'Ver todas las marcas' },
        ]);
      });

      it('leaves the person out of the text and the buttons without similar motos', async () => {
        await turnOnWithoutAdvisorButton();
        stockMotos.mockResolvedValue([]);

        await askForTheCobra();
        const run = await waitForRun();

        expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
          kind: 'buttons',
          body: first(
            'Ese modelo sí lo manejamos, pero ahora no tenemos stock, ni de otras parecidas. Puedes ver lo que tenemos disponible.'
          ),
          buttons: [{ id: 'brands_page:1', title: 'Ver marcas' }],
        });
        expect(run).toMatchObject({ fixedText: 'no_similar_motos_no_advisor' });
      });
    });

    it('hands over with the stock notice when nothing has stock', async () => {
      await turnOn();
      stockMotos.mockResolvedValue([]);
      stockBrands.mockResolvedValue([]);

      await askForTheCobra();

      const run = await expectHandoff('out_of_stock');
      expect(run).toMatchObject({ outOfStockProduct: 'Bera Cobra 200' });
      expect(sendInteractive).not.toHaveBeenCalled();
    });

    it('hands over with the stock notice when Saba does not answer', async () => {
      await turnOn();
      stockMotos.mockRejectedValue(
        new CatalogUnavailableError(false, 'Saba respondió 503')
      );

      await askForTheCobra();

      const run = await expectHandoff('out_of_stock');
      expect(run.errorDetail).toContain('Saba respondió 503');
    });

    it('hands over without offering them again when the customer insists', async () => {
      await turnOn();
      await askForTheCobra();
      await waitForRun();
      stockMotos.mockClear();
      sendInteractive.mockClear();

      await askForTheCobra('wamid.IN2', 60);
      const [, run] = await runsSoFar(2);

      expect(stockMotos).not.toHaveBeenCalled();
      expect(sendInteractive).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        handoffNotice('out_of_stock')
      );
      expect(run).toMatchObject({
        outcome: 'handoff',
        reason: 'out_of_stock',
        outOfStockProduct: 'Bera Cobra 200',
      });
    });

    it('hands over with out_of_stock and the general notice on "Hablar con asesor"', async () => {
      await turnOn();
      await askForTheCobra();
      await waitForRun();
      reply.mockClear();

      await receive(
        customerMessage('wamid.TAP', {
          type: 'interactive',
          interactive: {
            type: 'list_reply',
            list_reply: {
              id: 'out_of_stock_advisor',
              title: 'Hablar con asesor',
            },
          },
          timestamp: String(CUSTOMER_SENT_AT + 60),
        })
      );
      const [, run] = await runsSoFar(2);

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenLastCalledWith(
        '584140000001',
        handoffNotice('customer_requested')
      );
      expect(run).toMatchObject({
        outcome: 'handoff',
        reason: 'out_of_stock',
        fixedText: 'handoff_notice',
      });
      expect(await conversation()).toMatchObject({
        handoffReason: 'out_of_stock',
      });
    });

    it('offers them for a moto of an old list that has no stock any more', async () => {
      await turnOn();

      await receive(
        customerMessage('wamid.ROW', {
          type: 'interactive',
          interactive: {
            type: 'list_reply',
            list_reply: { id: 'moto:m-9', title: 'Bera Cobra 200' },
          },
        })
      );
      const run = await waitForRun();

      expect(reply).not.toHaveBeenCalled();
      expect(searchProducts).toHaveBeenCalledWith('Bera Cobra 200');
      expect(sendInteractive.mock.calls[0]?.[1]).toMatchObject({
        kind: 'list',
        button: 'Ver opciones',
      });
      expect(run).toMatchObject({
        outcome: 'answered',
        fixedText: 'similar_motos',
        outOfStockProduct: 'Bera Cobra 200',
      });
    });

    it('hands over as before when the model names no product', async () => {
      await turnOn();
      searchThen('bera cobra 200', { ...OUT_OF_STOCK, product: undefined });

      await receive(textMessage('¿tienen la cobra 200?'));

      await expectHandoff('out_of_stock');
      expect(stockMotos).not.toHaveBeenCalled();
    });
  });

  it('stays silent after handing over, even if the customer keeps writing', async () => {
    await turnOn();
    reply.mockResolvedValue({
      ...REPLY,
      kind: 'handoff',
      reason: 'customer_requested',
    });
    await receive(textMessage('quiero hablar con alguien', 'wamid.A'));
    await waitForRun();
    reply.mockClear();
    sendText.mockClear();

    await receive(textMessage('¿hola?', 'wamid.B'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(reply).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
    expect(await getTestDb().select().from(assistantRuns)).toHaveLength(1);
  });

  it('hands over with error when the model fails, without technical details', async () => {
    await turnOn();
    reply.mockRejectedValue(
      new ModelUnavailableError('api_error', 'Anthropic 529: overloaded')
    );

    await receive(textMessage('una consulta'));

    const run = await expectHandoff('error');
    expect(run.errorDetail).toBe('api_error: Anthropic 529: overloaded');
    expect(sendText).toHaveBeenCalledTimes(1);
  });

  it('hands over with error on a refusal', async () => {
    await turnOn();
    reply.mockRejectedValue(
      new ModelUnavailableError('refusal', 'el modelo se negó a responder')
    );

    await receive(textMessage('una consulta'));

    await expectHandoff('error');
  });

  it('hands over with error instead of sending a reply cut at the output cap', async () => {
    await turnOn();
    reply.mockRejectedValue(
      new ModelUnavailableError(
        'truncated',
        'el modelo llegó al tope de salida',
        { model: REPLY.model, usage: REPLY.usage }
      )
    );

    await receive(textMessage('¿Qué sedes tienen?'));

    const run = await expectHandoff('error');
    expect(run.errorDetail).toBe(
      'truncated: el modelo llegó al tope de salida'
    );
    expect(run.outputTokens).toBe(20);
    expect(sendText).toHaveBeenCalledTimes(1);
  });

  it('hands over with error when Saba rejects the assistant key', async () => {
    await turnOn();
    currentStores.mockResolvedValue({ stores: null, misconfigured: true });

    await receive(textMessage('¿Dónde queda Catia?'));

    await expectHandoff('error');
    expect(reply).not.toHaveBeenCalled();
  });

  it('hands over a message that is not text', async () => {
    await turnOn();

    await receive(
      customerMessage('wamid.IMG', {
        type: 'image',
        image: { id: 'media-1', mime_type: 'image/jpeg' },
      })
    );

    await expectHandoff('non_text');
    expect(reply).not.toHaveBeenCalled();
  });

  /** First exchange answered by the assistant; returns the conversation id. */
  async function chatStarted(): Promise<string> {
    await turnOn();
    await receive(textMessage('una consulta', 'wamid.A'));
    await waitForRun();
    reply.mockClear();
    sendText.mockClear();
    return (await conversation()).id;
  }

  async function customerWritesAgainAndNobodyAnswers(): Promise<void> {
    await receive(textMessage('¿siguen ahí?', 'wamid.B', 120));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reply).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
  }

  it('stays silent once the chat is assigned to someone', async () => {
    const id = await chatStarted();
    await getTestDb()
      .update(whatsappConversations)
      .set({ assignedTo: '11111111-1111-1111-1111-111111111111' })
      .where(eq(whatsappConversations.id, id));

    await customerWritesAgainAndNobodyAnswers();
  });

  it('stays silent once a person answers from the panel', async () => {
    const id = await chatStarted();
    await app
      .get<ReplyToConversationPort>(WHATSAPP_TOKENS.ReplyToConversation)
      .execute({
        conversationId: id,
        body: 'Hola, te atiende Ana',
        sentBy: '11111111-1111-1111-1111-111111111111',
      });
    sendText.mockClear();

    await customerWritesAgainAndNobodyAnswers();
  });

  it('stays silent once a person answers from the phone', async () => {
    const id = await chatStarted();
    await getTestDb().insert(whatsappMessages).values({
      conversationId: id,
      wamid: 'wamid.PHONE',
      direction: 'outbound',
      source: 'phone',
      type: 'text',
      body: 'te escribo desde el celular',
      waTimestamp: now,
    });

    await customerWritesAgainAndNobodyAnswers();
  });

  it('stays silent once someone turns it off in the chat', async () => {
    const id = await chatStarted();
    await app
      .get<ConversationActionsPort>(WHATSAPP_TOKENS.ConversationActions)
      .setAssistantEnabled(id, false, '11111111-1111-1111-1111-111111111111');

    await customerWritesAgainAndNobodyAnswers();
  });

  it('answers again once someone turns it back on, ignoring earlier replies by a person', async () => {
    const id = await chatStarted();
    await app
      .get<ReplyToConversationPort>(WHATSAPP_TOKENS.ReplyToConversation)
      .execute({
        conversationId: id,
        body: 'Listo, ya te atendí',
        sentBy: '11111111-1111-1111-1111-111111111111',
      });
    expect(await conversation()).toMatchObject({
      assistantPausedBy: '11111111-1111-1111-1111-111111111111',
    });
    now = new Date((CUSTOMER_SENT_AT + 600) * 1000);
    await app
      .get<ConversationActionsPort>(WHATSAPP_TOKENS.ConversationActions)
      .setAssistantEnabled(id, true, '11111111-1111-1111-1111-111111111111');
    sendText.mockClear();

    await receive(textMessage('otra pregunta', 'wamid.C', 900));

    await vi.waitFor(() => expect(reply).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect(sendText).toHaveBeenCalledWith('584140000001', FIRST_SENT_TEXT)
    );
  });

  it('turning it back on clears the "Necesita asesor" mark', async () => {
    await turnOn();
    reply.mockResolvedValueOnce({
      ...REPLY,
      kind: 'handoff',
      reason: 'customer_requested',
    });
    await receive(textMessage('quiero hablar con alguien', 'wamid.A'));
    await waitForRun();

    await app
      .get<ConversationActionsPort>(WHATSAPP_TOKENS.ConversationActions)
      .setAssistantEnabled(
        (await conversation()).id,
        true,
        '11111111-1111-1111-1111-111111111111'
      );

    expect(await conversation()).toMatchObject({
      handoffRequestedAt: null,
      handoffReason: null,
      assistantPausedAt: null,
    });
  });

  it('does not answer outside the 24 h window', async () => {
    await turnOn();
    now = new Date((CUSTOMER_SENT_AT + 25 * 60 * 60) * 1000);

    await receive(textMessage('una consulta'));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(reply).not.toHaveBeenCalled();
    expect(sendText).not.toHaveBeenCalled();
  });

  describe('product questions', () => {
    it('answers with what Saba returned when it is in stock', async () => {
      await turnOn();
      const text = 'Sí, tenemos la Moto Bera SBR 150 y hay stock.';
      searchThen('bera sbr', { ...REPLY, text });

      await receive(textMessage('¿tienen la bera sbr?'));
      const run = await waitForRun();

      expect(searchProducts).toHaveBeenCalledWith('bera sbr');
      expect(reply.mock.calls[1]?.[0].searches).toEqual([
        { callId: 'toolu_1', query: 'bera sbr', products: [BERA] },
      ]);
      expect(sendText).toHaveBeenCalledWith('584140000001', first(text));
      expect(run).toMatchObject({
        outcome: 'answered',
        toolCalls: [
          { tool: 'search_products', query: 'bera sbr', resultCount: 1 },
        ],
        inputTokens: 80,
      });
    });

    it('says the model is carried and hands over when it is out of stock', async () => {
      await turnOn();
      searchProducts.mockResolvedValue([{ ...BERA, inStock: false }]);
      searchThen('bera sbr', {
        ...REPLY,
        kind: 'handoff',
        reason: 'out_of_stock',
      });

      await receive(textMessage('¿tienen la bera sbr?'));
      const run = await expectHandoff('out_of_stock');

      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        expect.stringContaining('lo manejamos')
      );
      expect(run.toolCalls).toEqual([
        { tool: 'search_products', query: 'bera sbr', resultCount: 1 },
      ]);
    });

    describe('a moto Saba does not have', () => {
      const CLARIFICATION =
        'No encontré ese modelo. ¿Me dices la marca o el nombre exacto? También puedes ver las marcas que tenemos.';
      const NOT_FOUND: ModelReply = {
        ...REPLY,
        kind: 'handoff',
        reason: 'data_not_found',
      };

      async function runsSoFar(count: number) {
        return vi.waitFor(async () => {
          const runs = await getTestDb()
            .select()
            .from(assistantRuns)
            .orderBy(assistantRuns.createdAt);
          if (runs.length < count) throw new Error('faltan turnos');
          return runs;
        });
      }

      beforeEach(() => {
        searchProducts.mockResolvedValue([]);
      });

      it('asks for the brand or the exact name first, with "Ver marcas", without handing over', async () => {
        await turnOn();
        searchThen('yamaha r1', NOT_FOUND);

        await receive(textMessage('¿tienen la yamaha r1?'));
        const run = await waitForRun();

        expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
          kind: 'buttons',
          body: first(CLARIFICATION),
          buttons: [{ id: 'brands_page:1', title: 'Ver marcas' }],
        });
        expect(sendText).not.toHaveBeenCalled();
        expect(run).toMatchObject({
          outcome: 'answered',
          reason: null,
          fixedText: 'not_found_clarification',
          model: 'claude-sonnet-5-5',
          toolCalls: [
            { tool: 'search_products', query: 'yamaha r1', resultCount: 0 },
          ],
        });
        expect(await conversation()).toMatchObject({
          handoffReason: null,
          handoffRequestedAt: null,
        });
      });

      it('shows the brands on "Ver marcas"', async () => {
        await turnOn();
        searchThen('yamaha r1', NOT_FOUND);
        await receive(textMessage('¿tienen la yamaha r1?'));
        await waitForRun();
        reply.mockClear();

        await receive(
          tapMessage('brands_page:1', 'Ver marcas', 'wamid.TAP', 60)
        );
        const [, run] = await runsSoFar(2);

        expect(reply).not.toHaveBeenCalled();
        expect(run).toMatchObject({ fixedText: 'brands_list' });
      });

      it('hands over with data_not_found on the second moto not found in the chat', async () => {
        await turnOn();
        searchThen('yamaha r1', NOT_FOUND);
        await receive(textMessage('¿tienen la yamaha r1?', 'wamid.IN1'));
        await waitForRun();
        sendInteractive.mockClear();

        searchThen('kawasaki ninja', NOT_FOUND);
        await receive(textMessage('¿y la kawasaki ninja?', 'wamid.IN2', 60));
        const [, run] = await runsSoFar(2);

        expect(sendInteractive).not.toHaveBeenCalled();
        expect(sendText).toHaveBeenLastCalledWith(
          '584140000001',
          handoffNotice('data_not_found')
        );
        expect(run).toMatchObject({
          outcome: 'handoff',
          reason: 'data_not_found',
        });
        expect(await conversation()).toMatchObject({
          handoffReason: 'data_not_found',
        });
      });

      it('asks again in a chat that reopened', async () => {
        await turnOn();
        searchThen('yamaha r1', NOT_FOUND);
        await receive(textMessage('¿tienen la yamaha r1?', 'wamid.IN1'));
        await waitForRun();
        await getTestDb()
          .update(whatsappConversations)
          .set({ status: 'resolved' });

        searchThen('kawasaki ninja', NOT_FOUND);
        await receive(textMessage('¿y la kawasaki ninja?', 'wamid.IN2', 600));
        const [, run] = await runsSoFar(2);

        expect(run).toMatchObject({
          outcome: 'answered',
          fixedText: 'not_found_clarification',
        });
      });

      it('sends the words alone when WhatsApp rejects the button', async () => {
        await turnOn();
        sendInteractive.mockRejectedValueOnce(
          new MetaSendError(131009, 'Parameter value is not valid')
        );
        searchThen('yamaha r1', NOT_FOUND);

        await receive(textMessage('¿tienen la yamaha r1?'));
        const run = await waitForRun();

        expect(sendText).toHaveBeenCalledWith(
          '584140000001',
          first(CLARIFICATION)
        );
        expect(run).toMatchObject({
          outcome: 'answered',
          fixedText: 'not_found_clarification',
          fellBackToText: true,
        });
      });
    });

    describe('a store Saba does not have', () => {
      const STORE_NOT_FOUND_TEXT =
        'No tenemos sede ahí. Estas son nuestras sedes; elige una para ver su dirección y horario 👇';
      const NOT_FOUND: ModelReply = {
        ...REPLY,
        kind: 'handoff',
        reason: 'data_not_found',
      };
      const CATIA_ROW = {
        id: 'store:Catia',
        title: 'Catia',
        description: 'Av. Sucre',
      };

      it('says so and shows the stores, without handing over', async () => {
        await turnOn();
        reply.mockResolvedValue(NOT_FOUND);

        await receive(textMessage('¿tienen sede en Mérida?'));
        const run = await waitForRun();

        expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
          kind: 'list',
          // With the 🤖 the 👇 goes: one emoji per message.
          body: first(
            'No tenemos sede ahí. Estas son nuestras sedes; elige una para ver su dirección y horario'
          ),
          button: 'Ver sedes',
          sections: [{ rows: [CATIA_ROW] }],
        });
        expect(run).toMatchObject({
          outcome: 'answered',
          reason: null,
          fixedText: 'store_not_found',
          model: 'claude-sonnet-5-5',
          toolCalls: [],
        });
        expect(await conversation()).toMatchObject({
          handoffReason: null,
          handoffRequestedAt: null,
        });
      });

      it('shows them again every time: it never hands over for this', async () => {
        await turnOn();
        reply.mockResolvedValue(NOT_FOUND);
        await receive(textMessage('¿tienen sede en Mérida?', 'wamid.IN1'));
        await waitForRun();

        await receive(textMessage('¿y en Puerto Ordaz?', 'wamid.IN2', 60));
        await vi.waitFor(async () =>
          expect(await getTestDb().select().from(assistantRuns)).toHaveLength(2)
        );

        expect(sendInteractive).toHaveBeenLastCalledWith('584140000001', {
          kind: 'list',
          body: STORE_NOT_FOUND_TEXT,
          button: 'Ver sedes',
          sections: [{ rows: [CATIA_ROW] }],
        });
        expect(await conversation()).toMatchObject({ handoffReason: null });
      });

      it('writes the stores out when WhatsApp rejects the list', async () => {
        await turnOn();
        reply.mockResolvedValue(NOT_FOUND);
        sendInteractive.mockRejectedValueOnce(
          new MetaSendError(131009, 'Parameter value is not valid')
        );

        await receive(textMessage('¿tienen sede en Mérida?'));
        const run = await waitForRun();

        expect(sendText).toHaveBeenCalledWith(
          '584140000001',
          first(
            'No tenemos sede ahí. Estas son nuestras sedes; elige una para ver su dirección y horario\n\n• Catia\n\nEscríbeme el nombre de la sede que te interesa.'
          )
        );
        expect(run).toMatchObject({
          fixedText: 'store_not_found',
          fellBackToText: true,
        });
      });

      it('hands over with data_not_found when there are no stores to show', async () => {
        await turnOn();
        reply.mockResolvedValue(NOT_FOUND);
        currentStores.mockResolvedValue({ stores: null, misconfigured: false });

        await receive(textMessage('¿tienen sede en Mérida?'));

        await expectHandoff('data_not_found');
        expect(sendInteractive).not.toHaveBeenCalled();
      });
    });

    describe('something that is not a moto (not_a_motorcycle)', () => {
      const NOT_A_MOTORCYCLE_TEXT =
        'Por ahora solo vendemos motos, así que ese producto no lo tenemos. Si te interesa, puedes ver las marcas de motos que tenemos disponibles.';

      it('says only motos are sold and offers the brands, without handing over', async () => {
        await turnOn();
        reply.mockResolvedValue({ ...REPLY, kind: 'not_a_motorcycle' });

        await receive(textMessage('¿Venden cascos?'));
        const run = await waitForRun();

        expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
          kind: 'buttons',
          body: first(NOT_A_MOTORCYCLE_TEXT),
          buttons: [{ id: 'brands_page:1', title: 'Ver marcas' }],
        });
        expect(run).toMatchObject({
          outcome: 'answered',
          reason: null,
          fixedText: 'not_a_motorcycle',
          model: 'claude-sonnet-5-5',
        });
        expect(await conversation()).toMatchObject({
          handoffReason: null,
          handoffRequestedAt: null,
        });
      });

      it('says it every time: it never hands over', async () => {
        await turnOn();
        reply.mockResolvedValue({ ...REPLY, kind: 'not_a_motorcycle' });
        await receive(textMessage('¿Venden cascos?', 'wamid.IN1'));
        await waitForRun();

        await receive(textMessage('¿y repuestos?', 'wamid.IN2', 60));
        await vi.waitFor(async () =>
          expect(await getTestDb().select().from(assistantRuns)).toHaveLength(2)
        );

        expect(sendInteractive).toHaveBeenLastCalledWith('584140000001', {
          kind: 'buttons',
          body: NOT_A_MOTORCYCLE_TEXT,
          buttons: [{ id: 'brands_page:1', title: 'Ver marcas' }],
        });
        expect(await conversation()).toMatchObject({ handoffReason: null });
      });
    });

    describe('the prices text', () => {
      const PRICES = variantsOf('pricing');
      const BERA_PAGE = 'https://sabatransporte.com/product/p-1';
      const BERA_PRICES = `Los precios y el financiamiento de la Moto Bera SBR 150 los ves aquí: ${BERA_PAGE}\nSi quieres verla en persona, te digo dónde están nuestras sedes.`;
      const STORES_BUTTON = { id: 'welcome_stores', title: 'Sedes y horarios' };
      const ADVISOR_BUTTON = {
        id: 'welcome_advisor',
        title: 'Hablar con asesor',
      };
      const pricing = (product?: string): ModelReply => ({
        ...REPLY,
        kind: 'fixed',
        reply: 'pricing',
        ...(product ? { product } : {}),
      });

      /** It went out with its buttons, as an answer: no "Necesita asesor". */
      async function expectPricesText(
        body: string,
        buttons = [STORES_BUTTON, ADVISOR_BUTTON]
      ) {
        const run = await waitForRun();
        expect(sendText).not.toHaveBeenCalled();
        expect(sendInteractive).toHaveBeenCalledTimes(1);
        expect(sendInteractive).toHaveBeenCalledWith('584140000001', {
          kind: 'buttons',
          body: first(body),
          buttons,
        });
        expect(await conversation()).toMatchObject({
          handoffRequestedAt: null,
          handoffReason: null,
        });
        expect(run).toMatchObject({
          outcome: 'answered',
          reason: 'pricing',
          fixedText: 'pricing',
          fixedTextVariant: 1,
        });
        return run;
      }

      it('links the page of the one moto found, and keeps answering', async () => {
        await turnOn();
        // What the adapter returns for `transfer_to_human` with `pricing` and `product`.
        searchThen('bera sbr', pricing('Moto Bera SBR 150'));

        await receive(
          textMessage('¿en cuántas cuotas me dan la bera sbr?', 'wamid.A')
        );
        const run = await expectPricesText(BERA_PRICES);
        expect(run.toolCalls).toEqual([
          { tool: 'search_products', query: 'bera sbr', resultCount: 1 },
        ]);

        await receive(textMessage('¿y dónde queda Catia?', 'wamid.B', 100));

        await vi.waitFor(() => expect(sendText).toHaveBeenCalledTimes(1));
        expect(sendText).toHaveBeenLastCalledWith('584140000001', SENT_TEXT);
      });

      it('looks up the id of a moto found earlier in the chat', async () => {
        await turnOn();
        reply.mockResolvedValue(pricing('Moto Bera SBR 150'));

        await receive(textMessage('¿y cuánto cuesta?'));
        await expectPricesText(BERA_PRICES);

        expect(searchProducts).toHaveBeenCalledWith('Moto Bera SBR 150');
      });

      it.each([
        ['prices in general', pricing(), [BERA]],
        ['a moto Saba does not have', pricing('Bera SBR 900'), [BERA]],
        [
          'a moto without id',
          pricing('Moto Bera SBR 150'),
          [{ ...BERA, id: null }],
        ],
        [
          'a name two motos share',
          pricing('Moto Bera SBR 150'),
          [BERA, { ...BERA, id: 'p-2' }],
        ],
      ])('links the home page for %s', async (_case, decision, products) => {
        await turnOn();
        searchProducts.mockResolvedValue(products);
        searchThen('bera', decision);

        await receive(textMessage('¿cuánto cuestan las motos?'));
        await expectPricesText(PRICES[0] ?? '');
      });

      it('links the home page when Saba does not answer the lookup', async () => {
        await turnOn();
        searchProducts.mockRejectedValue(
          new CatalogUnavailableError(false, 'Saba respondió 503')
        );
        reply.mockResolvedValue(pricing('Moto Bera SBR 150'));

        await receive(textMessage('¿y cuánto cuesta?'));
        await expectPricesText(PRICES[0] ?? '');
      });

      it('replaces an answer with an amount by the home page text, even about a moto found', async () => {
        await turnOn();
        searchThen('bera sbr', {
          ...REPLY,
          text: 'La Bera SBR 150 tiene una inicial de US$ 300.',
        });

        await receive(textMessage('¿cuánto es la inicial de la bera sbr?'));
        const run = await expectPricesText(PRICES[0] ?? '');

        expect(JSON.stringify(sendInteractive.mock.calls)).not.toContain('300');
        expect(run.errorDetail).toContain('monto');
      });

      it('never sends an amount even without a currency sign', async () => {
        await turnOn();
        searchThen('bera sbr', {
          ...REPLY,
          text: 'La Bera SBR 150 sale en 12 cuotas de 80.',
        });

        await receive(textMessage('¿cuánto pago al mes por la bera sbr?'));
        await expectPricesText(PRICES[0] ?? '');

        expect(JSON.stringify(sendInteractive.mock.calls)).not.toContain(
          'cuotas de 80'
        );
      });

      it('offers only "Sedes y horarios" with the advisor button off', async () => {
        await getTestDb()
          .insert(assistantSettings)
          .values({ enabled: true, advisorButton: false });
        reply.mockResolvedValue(pricing());

        await receive(textMessage('¿cuánto cuesta una moto?'));
        await expectPricesText(PRICES[0] ?? '', [STORES_BUTTON]);
      });

      it('goes as plain text when WhatsApp rejects the buttons', async () => {
        await turnOn();
        sendInteractive.mockRejectedValueOnce(
          new MetaSendError(131009, 'Parameter value is not valid')
        );
        reply.mockResolvedValue(pricing());

        await receive(textMessage('¿cuánto cuesta una moto?'));
        const run = await waitForRun();

        expect(sendText).toHaveBeenCalledWith(
          '584140000001',
          first(PRICES[0] ?? '')
        );
        expect(run).toMatchObject({ reason: 'pricing', fellBackToText: true });
      });

      it('does not repeat the variation the chat got last', async () => {
        await turnOn();
        reply.mockResolvedValue(pricing());
        await receive(textMessage('¿cuánto cuesta una moto?', 'wamid.A'));
        await waitForRun();

        reply.mockResolvedValue(pricing('Moto Bera SBR 150'));
        await receive(textMessage('¿y la bera sbr?', 'wamid.B', 100));

        await vi.waitFor(() =>
          expect(sendInteractive).toHaveBeenCalledTimes(2)
        );
        expect(sendInteractive).toHaveBeenLastCalledWith('584140000001', {
          kind: 'buttons',
          body: `Aquí tienes el precio y las opciones de financiamiento de la Moto Bera SBR 150: ${BERA_PAGE}\n¿Quieres pasar a verla? Te cuento dónde quedan nuestras sedes.`,
          buttons: [STORES_BUTTON, ADVISOR_BUTTON],
        });
      });

      it('shows the stores when the customer taps "Sedes y horarios"', async () => {
        await turnOn();
        reply.mockResolvedValue(pricing());
        await receive(textMessage('¿cuánto cuesta una moto?', 'wamid.A'));
        await waitForRun();

        await receive(
          tapMessage('welcome_stores', 'Sedes y horarios', 'wamid.B', 100)
        );

        await vi.waitFor(() =>
          expect(sendInteractive).toHaveBeenCalledTimes(2)
        );
        expect(sendInteractive).toHaveBeenLastCalledWith(
          '584140000001',
          expect.objectContaining({ kind: 'list' })
        );
        expect(reply).toHaveBeenCalledTimes(1);
      });

      it('hands over as asked when the customer taps "Hablar con asesor"', async () => {
        await turnOn();
        reply.mockResolvedValue(pricing());
        await receive(textMessage('¿cuánto cuesta una moto?', 'wamid.A'));
        await waitForRun();

        await receive(
          tapMessage('welcome_advisor', 'Hablar con asesor', 'wamid.B', 100)
        );

        await vi.waitFor(async () =>
          expect(await conversation()).toMatchObject({
            handoffReason: 'customer_requested',
          })
        );
        expect(sendText).toHaveBeenLastCalledWith(
          '584140000001',
          HANDOFF_NOTICE
        );
      });

      it('hands over as asked when the customer insists on the price', async () => {
        await turnOn();
        reply.mockResolvedValue(pricing());
        await receive(textMessage('¿cuánto cuesta una moto?', 'wamid.A'));
        await waitForRun();

        reply.mockResolvedValue({
          ...REPLY,
          kind: 'handoff',
          reason: 'customer_requested',
        });
        await receive(
          textMessage('no me abre, dime tú cuánto es', 'wamid.B', 100)
        );

        await vi.waitFor(async () =>
          expect(await conversation()).toMatchObject({
            handoffReason: 'customer_requested',
          })
        );
        expect(sendText).toHaveBeenLastCalledWith(
          '584140000001',
          HANDOFF_NOTICE
        );
      });
    });

    it('hands over with error when Saba is down, without telling the customer why', async () => {
      await turnOn();
      searchProducts.mockRejectedValue(
        new CatalogUnavailableError(false, 'Saba respondió 429')
      );
      reply.mockResolvedValueOnce({
        ...REPLY,
        kind: 'search_products',
        callId: 'toolu_1',
        query: 'bera sbr',
      });

      await receive(textMessage('¿tienen la bera sbr?'));
      const run = await expectHandoff('error');

      expect(reply).toHaveBeenCalledTimes(1);
      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        first(HANDOFF_NOTICE)
      );
      expect(run).toMatchObject({
        errorDetail: expect.stringContaining('429'),
        toolCalls: [
          { tool: 'search_products', query: 'bera sbr', resultCount: null },
        ],
      });
    });
  });

  describe('reply limits', () => {
    async function runs() {
      return getTestDb().select().from(assistantRuns);
    }

    /**
     * Waits until the turn of this message left its row. The default 1 s of
     * `vi.waitFor` is too tight on a busy CI runner.
     */
    async function receiveAndWait(payload: unknown): Promise<void> {
      const before = (await runs()).length;
      await receive(payload);
      await vi.waitFor(
        async () => {
          if ((await runs()).length === before) {
            throw new Error('todavía no hay turno');
          }
        },
        { timeout: 5000 }
      );
    }

    /** The customer writes `seconds` after the first message; the clock follows. */
    function writesAt(body: string, wamid: string, seconds: number): unknown {
      now = new Date((CUSTOMER_SENT_AT + seconds + 1) * 1000);
      return textMessage(body, wamid, seconds);
    }

    /** Answered turns of other chats, as if the assistant had been busy today. */
    async function repliesElsewhere(count: number, at: Date): Promise<void> {
      await getTestDb()
        .insert(assistantRuns)
        .values(
          Array.from({ length: count }, () => ({
            conversationId: crypto.randomUUID(),
            inboundMessageIds: [crypto.randomUUID()],
            outcome: 'answered' as const,
            latencyMs: 10,
            createdAt: at,
          }))
        );
    }

    it('hands a contact over once with limit_reached after its replies of the last 24 h', async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, perContactDailyLimit: 2 });

      await receiveAndWait(writesAt('una consulta', 'wamid.A', 0));
      await receiveAndWait(writesAt('¿y Catia?', 'wamid.B', 100));
      expect(sendText).toHaveBeenCalledTimes(2);
      reply.mockClear();

      await receiveAndWait(writesAt('¿y el horario?', 'wamid.C', 200));
      const run = (await runs()).at(-1);
      expect(reply).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenLastCalledWith('584140000001', HANDOFF_NOTICE);
      expect(await conversation()).toMatchObject({
        handoffReason: 'limit_reached',
        assignedTo: null,
      });
      expect(run).toMatchObject({
        outcome: 'handoff',
        reason: 'limit_reached',
      });

      // Silent from then on: a single handoff, not one per message.
      sendText.mockClear();
      await receive(writesAt('¿hola?', 'wamid.D', 300));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(sendText).not.toHaveBeenCalled();
      expect(reply).not.toHaveBeenCalled();
      expect(await runs()).toHaveLength(3);
    });

    it('counts the fixed greeting, closing and prices texts as replies', async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, perContactDailyLimit: 3 });

      for (const [fixed, wamid, seconds] of [
        ['greeting', 'wamid.A', 0],
        ['pricing', 'wamid.B', 100],
        ['closing', 'wamid.C', 200],
      ] as const) {
        reply.mockResolvedValueOnce({ ...REPLY, kind: 'fixed', reply: fixed });
        await receiveAndWait(writesAt('una consulta', wamid, seconds));
      }
      reply.mockClear();

      await receiveAndWait(writesAt('¿y Catia?', 'wamid.D', 300));
      expect(reply).not.toHaveBeenCalled();
      expect((await runs()).at(-1)).toMatchObject({
        outcome: 'handoff',
        reason: 'limit_reached',
      });
    });

    it('answers the contact again once its replies are older than 24 h', async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, perContactDailyLimit: 2 });
      await receiveAndWait(writesAt('una consulta', 'wamid.A', 0));
      await receiveAndWait(writesAt('¿y Catia?', 'wamid.B', 100));

      // At the limit within 24 h this would hand over; a day later it answers.
      await receiveAndWait(
        writesAt('¿siguen ahí?', 'wamid.C', 24 * 60 * 60 + 200)
      );

      expect(sendText).toHaveBeenCalledTimes(3);
      expect(sendText).toHaveBeenLastCalledWith('584140000001', SENT_TEXT);
      expect((await runs()).at(-1)).toMatchObject({ outcome: 'answered' });
      expect(await conversation()).toMatchObject({ handoffReason: null });
    });

    it('counts several messages answered together as a single reply', async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, perContactDailyLimit: 2 });

      now = new Date((CUSTOMER_SENT_AT + 3) * 1000);
      await receiveAndWait({
        messaging_product: 'whatsapp',
        contacts: [{ wa_id: '584140000001', profile: { name: 'Cliente' } }],
        messages: ['hola', 'buenas', '¿dónde queda Catia?'].map((body, i) => ({
          id: `wamid.G${i}`,
          from: '584140000001',
          timestamp: String(CUSTOMER_SENT_AT + i),
          type: 'text',
          text: { body },
        })),
      });
      await new Promise((resolve) => setTimeout(resolve, 50));
      await receiveAndWait(writesAt('¿y el horario?', 'wamid.H', 100));

      expect(sendText).toHaveBeenCalledTimes(2);
      expect(sendText).toHaveBeenLastCalledWith('584140000001', SENT_TEXT);
      expect((await runs()).map((r) => r.outcome)).toEqual([
        'answered',
        'answered',
      ]);
    });

    it("stays silent for the rest of the day once the day's limit is reached, without a handoff", async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, dailyReplyLimit: 3 });
      await repliesElsewhere(3, now);

      await receive(textMessage('una consulta'));
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
      expect(await conversation()).toMatchObject({
        handoffRequestedAt: null,
        handoffReason: null,
      });
      expect(await runs()).toHaveLength(3);
    });

    it("stays silent on a tap once the day's limit is reached", async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, dailyReplyLimit: 3 });
      await repliesElsewhere(3, now);

      await receive(tapMessage('welcome_advisor', 'Hablar con asesor'));
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(sendText).not.toHaveBeenCalled();
      expect(await conversation()).toMatchObject({
        handoffRequestedAt: null,
        handoffReason: null,
      });
      expect(await runs()).toHaveLength(3);
    });

    it('answers again after midnight in Venezuela', async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, dailyReplyLimit: 3 });
      // 23:59 in Caracas: the day's three replies went out a minute ago.
      const midnight = Date.parse('2026-10-08T04:00:00Z') / 1000;
      await repliesElsewhere(3, new Date((midnight - 60) * 1000));
      const sentAt = (seconds: number) => seconds - CUSTOMER_SENT_AT;

      // Its wait ends before midnight too.
      now = new Date((midnight - 90) * 1000);
      await receive(
        textMessage('una consulta', 'wamid.A', sentAt(midnight - 100))
      );
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(sendText).not.toHaveBeenCalled();

      now = new Date((midnight + 30) * 1000);
      await receiveAndWait(
        textMessage('¿siguen ahí?', 'wamid.B', sentAt(midnight + 20))
      );
      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        `Buenas noches, te responde el asistente virtual de Saba Transporte 🤖.\n\n${ANSWER_TEXT}\n\nCatia: https://maps.app.goo.gl/x`
      );
      expect((await runs()).at(-1)).toMatchObject({ outcome: 'answered' });
    });
  });

  describe('waiting for the customer to finish', () => {
    /** The customer writes `seconds` after the first message; the clock follows. */
    function sentAt(body: string, wamid: string, seconds: number): unknown {
      now = new Date((CUSTOMER_SENT_AT + seconds) * 1000);
      return textMessage(body, wamid, seconds);
    }

    async function pendingRows() {
      return getTestDb().select().from(assistantPendingReplies);
    }

    it('each message restarts the 8 s wait; then one reply covers all of them', async () => {
      await turnOn();

      await deliver(sentAt('una consulta', 'wamid.A', 0));
      await deliver(sentAt('una pregunta', 'wamid.B', 5));
      await deliver(sentAt('¿dónde queda Catia?', 'wamid.C', 9));

      // 16 s after the first, but only 7 s after the last: still waiting.
      expect(await sweepAfter(7)).toBe(0);
      expect(reply).not.toHaveBeenCalled();

      expect(await sweepAfter(1)).toBe(1);
      expect(reply).toHaveBeenCalledTimes(1);
      expect(reply.mock.calls[0]?.[0].turns).toEqual([
        {
          role: 'user',
          content: 'una consulta\nuna pregunta\n¿dónde queda Catia?',
        },
      ]);
      expect(sendText).toHaveBeenCalledTimes(1);
      const runs = await getTestDb().select().from(assistantRuns);
      expect(runs).toHaveLength(1);
      expect(runs[0]?.inboundMessageIds).toHaveLength(3);
      expect(await pendingRows()).toEqual([]);
    });

    it('never waits more than 30 s for someone who keeps writing', async () => {
      await turnOn();
      for (const second of [0, 7, 14, 21, 28]) {
        await deliver(sentAt(`mensaje ${second}`, `wamid.${second}`, second));
      }

      // 29 s after the first: the last one is only 1 s old, but the cap is near.
      expect(await sweepAfter(1)).toBe(0);
      expect(await sweepAfter(1)).toBe(1);
      expect(sendText).toHaveBeenCalledTimes(1);
      const [run] = await getTestDb().select().from(assistantRuns);
      expect(run?.inboundMessageIds).toHaveLength(5);
    });

    it('the wait survives a restart of the API', async () => {
      await turnOn();
      await deliver(sentAt('una consulta', 'wamid.A', 0));

      await app.close();
      await startApp();

      expect(await sweepAfter(8)).toBe(1);
      expect(sendText).toHaveBeenCalledWith('584140000001', FIRST_SENT_TEXT);
    });

    it('a message that arrives after the reply starts a new wait', async () => {
      await turnOn();
      await receive(sentAt('una consulta', 'wamid.A', 0));
      expect(sendText).toHaveBeenCalledTimes(1);

      await deliver(sentAt('¿y el horario?', 'wamid.B', 60));
      expect(await sweepAfter(7)).toBe(0);
      expect(await sweepAfter(1)).toBe(1);

      expect(sendText).toHaveBeenCalledTimes(2);
      expect(reply.mock.calls[1]?.[0].turns.at(-1)).toEqual({
        role: 'user',
        content: '¿y el horario?',
      });
    });

    it('answers a message that arrived while the previous reply was being written', async () => {
      await turnOn();
      await deliver(sentAt('una consulta', 'wamid.A', 0));
      reply.mockImplementationOnce(async () => {
        // The customer writes while the model thinks: it lands before the reply.
        await deliver(sentAt('¿dónde queda Catia?', 'wamid.B', 9));
        now = new Date((CUSTOMER_SENT_AT + 10) * 1000);
        return REPLY;
      });

      expect(await sweepAfter(8)).toBe(1);
      expect(await sweepAfter(8)).toBe(1);

      expect(reply).toHaveBeenCalledTimes(2);
      expect(reply.mock.calls[1]?.[0].turns.at(-1)).toEqual({
        role: 'user',
        content: '¿dónde queda Catia?',
      });
      expect(sendText).toHaveBeenCalledTimes(2);
    });

    it('does not answer if a person takes the chat during the wait', async () => {
      await turnOn();
      await deliver(sentAt('una consulta', 'wamid.A', 0));
      await getTestDb()
        .update(whatsappConversations)
        .set({ assignedTo: '11111111-1111-1111-1111-111111111111' });

      expect(await sweepAfter(8)).toBe(1);

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
      expect(sendTypingIndicator).not.toHaveBeenCalled();
      // Nothing left waiting: the turn ended, it just had nothing to say.
      expect(await pendingRows()).toEqual([]);
    });

    it('does not answer if the assistant is switched off during the wait', async () => {
      await turnOn();
      await deliver(sentAt('una consulta', 'wamid.A', 0));
      await getTestDb().update(assistantSettings).set({ enabled: false });

      await sweepAfter(8);

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).not.toHaveBeenCalled();
    });

    it('waits as long as the settings say, read when the message arrives', async () => {
      await getTestDb()
        .insert(assistantSettings)
        .values({ enabled: true, debounceSeconds: 3, maxWaitSeconds: 10 });

      await deliver(sentAt('una consulta', 'wamid.A', 0));

      expect(await sweepAfter(2)).toBe(0);
      expect(await sweepAfter(1)).toBe(1);
      expect(sendText).toHaveBeenCalledTimes(1);
    });

    it('shows "escribiendo" on the customer\'s last message before the reply', async () => {
      await turnOn();
      await deliver(sentAt('una consulta', 'wamid.A', 0));
      await deliver(sentAt('¿dónde queda Catia?', 'wamid.B', 2));

      await sweepAfter(8);

      expect(sendTypingIndicator).toHaveBeenCalledWith('wamid.B');
      expect(sendTypingIndicator.mock.invocationCallOrder[0]).toBeLessThan(
        sendText.mock.invocationCallOrder[0] ?? 0
      );
    });

    it('hands over once a batch with an image among the texts', async () => {
      await turnOn();
      await deliver(sentAt('mira esta foto', 'wamid.A', 0));
      await deliver(
        customerMessage('wamid.IMG', {
          type: 'image',
          image: { id: 'media-1', mime_type: 'image/jpeg' },
          timestamp: String(CUSTOMER_SENT_AT + 1),
        })
      );

      await sweepAfter(9);

      expect(reply).not.toHaveBeenCalled();
      expect(sendText).toHaveBeenCalledTimes(1);
      expect(sendText).toHaveBeenCalledWith(
        '584140000001',
        first(HANDOFF_NOTICE)
      );
      const [run] = await getTestDb().select().from(assistantRuns);
      expect(run).toMatchObject({ outcome: 'handoff', reason: 'non_text' });
      expect(run?.inboundMessageIds).toHaveLength(2);
    });
  });
});

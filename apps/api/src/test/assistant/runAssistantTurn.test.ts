import { describe, expect, it, vi } from 'vitest';
import type {
  AssistantModelPort,
  ModelReply,
} from '../../modules/assistant/application/ports/out/AssistantModelPort';
import type {
  ChannelChat,
  InteractiveMessage,
  InteractiveSendResult,
} from '../../modules/assistant/application/ports/out/ChatChannelPort';
import type { StoresSnapshot } from '../../modules/assistant/application/ports/out/StoresSourcePort';
import { RunAssistantTurnUseCase } from '../../modules/assistant/application/use-cases/RunAssistantTurnUseCase';
import {
  CatalogUnavailableError,
  ModelUnavailableError,
} from '../../modules/assistant/domain/AssistantErrors';
import type { NewAssistantRun } from '../../modules/assistant/domain/AssistantRun';
import {
  type AssistantSettings,
  DEFAULT_ASSISTANT_SETTINGS,
} from '../../modules/assistant/domain/AssistantSettings';
import { type FixedReply } from '../../modules/assistant/domain/fixedReplies';
import {
  type FixedText,
  variantsOf,
} from '../../modules/assistant/domain/fixedTexts';
import {
  type HandoffReason,
  handoffNoticeFor,
} from '../../modules/assistant/domain/handoff';
import type { Product } from '../../modules/assistant/domain/product';
import {
  WELCOME_OPTIONS,
  welcomeAsText,
  welcomeOptions,
} from '../../modules/assistant/domain/welcome';

const NOW = new Date('2026-10-21T15:00:00Z');
const OPENED_AT = new Date(NOW.getTime() - 60 * 60_000);
// With no variation sent yet and `random` at 0, the first one goes out.
const CLOSING_REPLY = variantsOf('closing')[0];
const PRICES_HOME = variantsOf('pricing')[0];
const HANDOFF_NOTICE = variantsOf('handoff_notice')[0];
const handoffNotice = (reason: HandoffReason): string | undefined =>
  variantsOf(handoffNoticeFor(reason))[0];
const USAGE = {
  inputTokens: 40,
  outputTokens: 20,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};
const ANSWER_TEXT = 'Catia queda en la Av. Sucre.';
const ANSWER: ModelReply = {
  kind: 'answer',
  text: ANSWER_TEXT,
  model: 'claude-sonnet-5-5',
  usage: USAGE,
};
const BERA: Product = {
  id: 'p-1',
  name: 'Moto Bera SBR 150',
  model: 'SBR 150',
  brand: 'Bera',
  categories: ['Motos'],
  inStock: true,
};
const SEARCH: ModelReply = {
  kind: 'search_products',
  callId: 'toolu_1',
  query: 'bera sbr',
  model: 'claude-sonnet-5-5',
  usage: USAGE,
};
const IMAGE = {
  id: 'img-1',
  source: 'customer',
  type: 'image',
  body: null,
  status: null,
} as const;
const tap = (id: string, replyId: string, body: string) =>
  ({
    id,
    source: 'customer',
    type: 'interactive',
    body,
    status: null,
    replyId,
  }) as const;
const ADVISOR_TAP = tap('tap-1', 'welcome_advisor', 'Hablar con asesor');
// A button the code no longer answers on its own, from an older message.
const OTHER_TAP = tap('tap-1', 'old_option', 'Ver ofertas');
const CHAT: ChannelChat = {
  waId: '584140000001',
  lastInboundAt: new Date(NOW.getTime() - 60_000),
  handoffRequestedAt: null,
  assigned: false,
  personReplied: false,
  assistantRepliedSinceOpened: true,
  openedAt: OPENED_AT,
  assistantPaused: false,
  customer: { sabaFullName: null, profileName: null },
  messages: [
    {
      id: 'in-1',
      source: 'customer',
      type: 'text',
      body: 'hola',
      status: null,
    },
    {
      id: 'in-2',
      source: 'customer',
      type: 'text',
      body: '¿dónde queda Catia?',
      status: null,
    },
  ],
};

function setup({
  chat = CHAT,
  chatWhenSending = chat,
  stores = { stores: [], misconfigured: false },
  reply = vi.fn(async (): Promise<ModelReply> => ANSWER),
  search = vi.fn(async (_query: string): Promise<Product[]> => [BERA]),
  send = vi.fn(async (_id: string, _body: string) => ({ id: 'out-1' })),
  sendInteractive = vi.fn(
    async (
      _id: string,
      _message: InteractiveMessage
    ): Promise<InteractiveSendResult> => ({ status: 'sent', id: 'out-1' })
  ),
  record = vi.fn(async (_run: NewAssistantRun): Promise<void> => undefined),
  countReplies = vi.fn(async (): Promise<number> => 0),
  lastFixedTextVariant = vi.fn(async (): Promise<number | null> => null),
  random = 0,
  simpleReplies = true,
  advisorButton = true,
  limits = {},
}: {
  chat?: ChannelChat;
  /** What the chat looks like once the model has answered. */
  chatWhenSending?: ChannelChat;
  stores?: StoresSnapshot;
  reply?: (
    input: Parameters<AssistantModelPort['reply']>[0]
  ) => Promise<ModelReply>;
  search?: (query: string) => Promise<Product[]>;
  send?: (id: string, body: string) => Promise<{ id: string }>;
  sendInteractive?: (
    id: string,
    message: InteractiveMessage
  ) => Promise<InteractiveSendResult>;
  record?: (run: NewAssistantRun) => Promise<void>;
  countReplies?: (filter: {
    since: Date;
    conversationId?: string;
  }) => Promise<number>;
  lastFixedTextVariant?: (filter: {
    conversationId: string;
    text: FixedText;
    since: Date;
  }) => Promise<number | null>;
  random?: number;
  simpleReplies?: boolean;
  advisorButton?: boolean;
  limits?: Partial<
    Pick<AssistantSettings, 'perContactDailyLimit' | 'dailyReplyLimit'>
  >;
} = {}) {
  const requestHandoff = vi.fn(async (): Promise<void> => undefined);
  const showTyping = vi.fn(async (_id: string): Promise<void> => undefined);
  const useCase = new RunAssistantTurnUseCase(
    {
      get: async () => ({
        ...DEFAULT_ASSISTANT_SETTINGS,
        enabled: true,
        simpleReplies,
        advisorButton,
        ...limits,
      }),
    },
    {
      read: vi.fn(async () => chatWhenSending).mockResolvedValueOnce(chat),
      sendAsAssistant: send,
      sendInteractiveAsAssistant: sendInteractive,
      requestHandoff,
      showTyping,
    },
    { current: async () => stores },
    {
      search,
      stockBrands: vi.fn(async () => []),
      stockMotos: vi.fn(async () => []),
    },
    { reply },
    {
      record,
      countReplies,
      lastFixedTextVariant,
      offeredSimilarMotos: async () => false,
      explainSentMessage: async () => null,
      tally: async () => {
        throw new Error('a turn never tallies');
      },
      deleteCreatedBefore: async () => 0,
    },
    { now: () => NOW },
    { next: () => random }
  );
  const turn = (messageIds = ['in-1', 'in-2']) =>
    useCase.execute({ conversationId: 'c-1', messageIds });
  return {
    turn,
    reply,
    search,
    send,
    sendInteractive,
    record,
    countReplies,
    lastFixedTextVariant,
    requestHandoff,
    showTyping,
  };
}

describe('RunAssistantTurnUseCase', () => {
  it('answers all the messages of the batch once and records the turn', async () => {
    const { turn, send, record, requestHandoff, reply } = setup();

    expect(await turn()).toBe('answered');
    expect(vi.mocked(reply).mock.calls[0]?.[0].turns).toEqual([
      { role: 'user', content: 'hola\n¿dónde queda Catia?' },
    ]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('c-1', ANSWER_TEXT);
    expect(requestHandoff).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        inboundMessageIds: ['in-1', 'in-2'],
        sentMessageId: 'out-1',
        outcome: 'answered',
        usage: USAGE,
      })
    );
  });

  it.each([true, false])(
    'asks the model with the brevity rules only when simple replies is %s',
    async (simpleReplies) => {
      const { turn, reply } = setup({ simpleReplies });

      await turn();
      const [input] = vi.mocked(reply).mock.calls[0] ?? [];
      expect(input?.instructions.includes('en 1 o 2 frases')).toBe(
        simpleReplies
      );
    }
  );

  it('searches Saba when the model asks, and answers with the result', async () => {
    const reply = vi
      .fn<AssistantModelPort['reply']>()
      .mockResolvedValueOnce(SEARCH)
      .mockResolvedValueOnce(ANSWER);
    const { turn, search, send, record } = setup({ reply });

    expect(await turn()).toBe('answered');
    expect(search).toHaveBeenCalledWith('bera sbr');
    expect(reply).toHaveBeenCalledTimes(2);
    expect(reply.mock.calls[1]?.[0].searches).toEqual([
      { callId: 'toolu_1', query: 'bera sbr', products: [BERA] },
    ]);
    expect(send).toHaveBeenCalledWith('c-1', ANSWER_TEXT);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'answered',
        toolCalls: [
          { tool: 'search_products', query: 'bera sbr', resultCount: 1 },
        ],
        // Both calls to the model are billed.
        usage: { ...USAGE, inputTokens: 80, outputTokens: 40 },
      })
    );
  });

  it('hands over with error when Saba does not answer the search', async () => {
    const reply = vi
      .fn<AssistantModelPort['reply']>()
      .mockResolvedValue(SEARCH);
    const { turn, send, requestHandoff, record } = setup({
      reply,
      search: vi.fn(async (): Promise<Product[]> => {
        throw new CatalogUnavailableError(false, 'Saba respondió 429');
      }),
    });

    expect(await turn()).toBe('handoff');
    expect(reply).toHaveBeenCalledTimes(1);
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
    expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'handoff',
        reason: 'error',
        errorDetail: expect.stringContaining('Saba respondió 429'),
        toolCalls: [
          { tool: 'search_products', query: 'bera sbr', resultCount: null },
        ],
        usage: USAGE,
      })
    );
  });

  it('hands over with error when the model keeps searching', async () => {
    const reply = vi
      .fn<AssistantModelPort['reply']>()
      .mockResolvedValue(SEARCH);
    const { turn, search, requestHandoff, record } = setup({ reply });

    expect(await turn()).toBe('handoff');
    expect(search).toHaveBeenCalledTimes(3);
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'error',
        toolCalls: expect.arrayContaining([
          expect.objectContaining({ tool: 'search_products' }),
        ]),
      })
    );
  });

  it('keeps the tokens of earlier calls when a later one fails', async () => {
    const reply = vi
      .fn<AssistantModelPort['reply']>()
      .mockResolvedValueOnce(SEARCH)
      .mockRejectedValueOnce(new ModelUnavailableError('api_error', 'caído'));
    const { turn, record } = setup({ reply });

    expect(await turn()).toBe('handoff');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'error',
        model: 'claude-sonnet-5-5',
        usage: USAGE,
      })
    );
  });

  it('stays silent while the chat waits for a person', async () => {
    const { turn, reply, send } = setup({
      chat: { ...CHAT, handoffRequestedAt: NOW },
    });

    expect(await turn()).toBe('ignored');
    expect(reply).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ['assigned to someone', { assigned: true }],
    [
      'answered by a person from the panel or the phone',
      { personReplied: true },
    ],
    ['paused', { assistantPaused: true }],
  ] as const)('stays silent while the chat is %s', async (_case, attention) => {
    const { turn, reply, send, requestHandoff } = setup({
      chat: { ...CHAT, ...attention },
    });

    expect(await turn()).toBe('ignored');
    expect(reply).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(requestHandoff).not.toHaveBeenCalled();
  });

  it('stays silent with a person on it even for an image', async () => {
    const { turn, requestHandoff, showTyping } = setup({
      chat: { ...CHAT, personReplied: true, messages: [IMAGE] },
    });

    expect(await turn(['img-1'])).toBe('ignored');
    expect(showTyping).not.toHaveBeenCalled();
    expect(requestHandoff).not.toHaveBeenCalled();
  });

  it('does not send if a person took the chat while the model was answering', async () => {
    const { turn, send, requestHandoff, record } = setup({
      chatWhenSending: { ...CHAT, personReplied: true },
    });

    expect(await turn()).toBe('ignored');
    expect(send).not.toHaveBeenCalled();
    expect(requestHandoff).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'error',
        reason: 'person_took_over',
        sentMessageId: null,
        usage: USAGE,
      })
    );
  });

  it('hands over with the reason the model chose, with a fixed notice', async () => {
    const { turn, send, requestHandoff, record } = setup({
      reply: vi.fn(
        async (): Promise<ModelReply> => ({
          kind: 'handoff',
          reason: 'customer_requested',
          model: 'claude-sonnet-5-5',
          usage: USAGE,
        })
      ),
    });

    expect(await turn()).toBe('handoff');
    expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'customer_requested');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'handoff',
        reason: 'customer_requested',
        sentMessageId: 'out-1',
        usage: USAGE,
      })
    );
  });

  it('tells the customer the model is carried when it is out of stock', async () => {
    const { turn, send, requestHandoff } = setup({
      reply: vi.fn(
        async (): Promise<ModelReply> => ({
          kind: 'handoff',
          reason: 'out_of_stock',
          model: 'claude-sonnet-5-5',
          usage: USAGE,
        })
      ),
    });

    expect(await turn()).toBe('handoff');
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'out_of_stock');
    expect(send).toHaveBeenCalledWith('c-1', handoffNotice('out_of_stock'));
  });

  it.each([['closing', CLOSING_REPLY]] as const)(
    'sends the fixed %s text the model picked, as an answer that counts',
    async (fixed, text) => {
      const { turn, send, requestHandoff, record } = setup({
        reply: vi.fn(
          async (): Promise<ModelReply> => ({
            kind: 'fixed',
            reply: fixed,
            model: 'claude-sonnet-5-5',
            usage: USAGE,
          })
        ),
      });

      expect(await turn()).toBe('answered');
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith('c-1', text);
      expect(requestHandoff).not.toHaveBeenCalled();
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'answered',
          reason: fixed,
          sentMessageId: 'out-1',
          errorDetail: null,
          usage: USAGE,
        })
      );
    }
  );

  it('never sends an answer with an amount: it sends the prices text, without a handoff', async () => {
    const { turn, send, sendInteractive, requestHandoff, record } = setup({
      reply: vi.fn(
        async (): Promise<ModelReply> => ({
          ...ANSWER,
          text: 'La Bera SBR 150 cuesta $1.200.',
        })
      ),
    });

    expect(await turn()).toBe('answered');
    expect(requestHandoff).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(sendInteractive).toHaveBeenCalledWith(
      'c-1',
      expect.objectContaining({ kind: 'buttons', body: PRICES_HOME })
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'answered',
        reason: 'pricing',
        errorDetail: expect.stringContaining('monto'),
        usage: USAGE,
      })
    );
  });

  it('hands over with error when the fixed text cannot be sent', async () => {
    const send = vi
      .fn(async (_id: string, _body: string) => ({ id: 'out-2' }))
      .mockRejectedValueOnce(new Error('Meta 500'));
    const { turn, requestHandoff, record } = setup({
      send,
      reply: vi.fn(
        async (): Promise<ModelReply> => ({
          kind: 'fixed',
          reply: 'closing',
          model: 'claude-sonnet-5-5',
          usage: USAGE,
        })
      ),
    });

    expect(await turn()).toBe('handoff');
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'handoff',
        reason: 'error',
        errorDetail: expect.stringContaining('Meta 500'),
      })
    );
  });

  describe('the first reply since the chat (re)opened', () => {
    const FIRST = { ...CHAT, assistantRepliedSinceOpened: false };
    // NOW is 11:00 in Venezuela.
    const INTRO =
      'Buenos días, te responde el asistente virtual de Saba Transporte 🤖.';
    const fixedReply = (fixed: FixedReply) =>
      vi.fn(
        async (): Promise<ModelReply> => ({
          kind: 'fixed',
          reply: fixed,
          model: 'claude-sonnet-5-5',
          usage: USAGE,
        })
      );

    it('puts the introduction before the answer, in the same paragraph', async () => {
      const { turn, send } = setup({ chat: FIRST });

      expect(await turn()).toBe('answered');
      expect(send).toHaveBeenCalledWith('c-1', `${INTRO}\n\n${ANSWER_TEXT}`);
    });

    it.each([['closing', CLOSING_REPLY]] as const)(
      'puts it before the fixed %s text',
      async (fixed, text) => {
        const { turn, send } = setup({ chat: FIRST, reply: fixedReply(fixed) });

        await turn();
        expect(send).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledWith('c-1', `${INTRO}\n\n${text}`);
      }
    );

    it('drops the emoji of the fixed text that goes with it', async () => {
      const { turn, send } = setup({
        chat: FIRST,
        reply: fixedReply('closing'),
        random: 0.99,
      });

      await turn();
      expect(send).toHaveBeenCalledWith(
        'c-1',
        `${INTRO}\n\n${variantsOf('closing')[2]?.replace(' 🙌', '')}`
      );
    });

    it('puts it before the prices text that replaces an answer with an amount', async () => {
      const { turn, sendInteractive } = setup({
        chat: FIRST,
        reply: vi.fn(
          async (): Promise<ModelReply> => ({
            ...ANSWER,
            text: 'Cuesta $1.200.',
          })
        ),
      });

      await turn();
      expect(sendInteractive).toHaveBeenCalledWith(
        'c-1',
        expect.objectContaining({ body: `${INTRO}\n\n${PRICES_HOME}` })
      );
    });

    it("puts it before a handoff notice, the model's or the code's", async () => {
      const chosen = setup({
        chat: FIRST,
        reply: vi.fn(
          async (): Promise<ModelReply> => ({
            kind: 'handoff',
            reason: 'customer_requested',
            model: 'claude-sonnet-5-5',
            usage: USAGE,
          })
        ),
      });
      await chosen.turn();
      expect(chosen.send).toHaveBeenCalledWith(
        'c-1',
        `${INTRO}\n\n${HANDOFF_NOTICE}`
      );

      const image = setup({ chat: { ...FIRST, messages: [IMAGE] } });
      await image.turn(['img-1']);
      expect(image.send).toHaveBeenCalledWith(
        'c-1',
        `${INTRO}\n\n${HANDOFF_NOTICE}`
      );
    });

    it('keeps it on the notice when the reply with it could not be sent', async () => {
      const send = vi
        .fn(async (_id: string, _body: string) => ({ id: 'out-2' }))
        .mockRejectedValueOnce(new Error('Meta 500'));
      const { turn } = setup({ chat: FIRST, send });

      expect(await turn()).toBe('handoff');
      expect(send).toHaveBeenLastCalledWith(
        'c-1',
        `${INTRO}\n\n${HANDOFF_NOTICE}`
      );
    });

    it('later replies go without it', async () => {
      const { turn, send } = setup({ reply: fixedReply('closing') });

      await turn();
      expect(send).toHaveBeenCalledWith('c-1', CLOSING_REPLY);
    });

    describe("with the customer's name", () => {
      const NAMED = {
        ...FIRST,
        customer: { sabaFullName: null, profileName: 'María José' },
      };
      const NAMED_INTRO =
        'Buenos días, María, te responde el asistente virtual de Saba Transporte 🤖.';

      it('greets by the first name of the WhatsApp profile', async () => {
        const { turn, send } = setup({ chat: NAMED });

        await turn();
        expect(send).toHaveBeenCalledWith(
          'c-1',
          `${NAMED_INTRO}\n\n${ANSWER_TEXT}`
        );
      });

      it('prefers the name of the Saba customer the chat is linked to', async () => {
        const { turn, send } = setup({
          chat: {
            ...FIRST,
            customer: { sabaFullName: 'PEDRO GÓMEZ', profileName: 'Juan' },
          },
        });

        await turn();
        expect(send).toHaveBeenCalledWith(
          'c-1',
          `Buenos días, Pedro, te responde el asistente virtual de Saba Transporte 🤖.\n\n${ANSWER_TEXT}`
        );
      });

      it.each(['Mami 💕', 'Repuestos JJ', 'Juan 123', '💕✨'])(
        'goes without a name with the profile %o',
        async (profileName) => {
          const { turn, send } = setup({
            chat: { ...FIRST, customer: { sabaFullName: null, profileName } },
          });

          await turn();
          expect(send).toHaveBeenCalledWith(
            'c-1',
            `${INTRO}\n\n${ANSWER_TEXT}`
          );
        }
      );

      it('greets by name on the welcome and on a handoff notice too', async () => {
        const welcome = setup({
          chat: {
            ...NAMED,
            messages: [
              {
                id: 'in-1',
                source: 'customer',
                type: 'text',
                body: 'hola',
                status: null,
              },
            ],
          },
        });
        await welcome.turn(['in-1']);
        expect(
          vi.mocked(welcome.sendInteractive).mock.calls[0]?.[1].body
        ).toMatch(new RegExp(`^${NAMED_INTRO.replace(/[.?()]/g, '\\$&')}`));

        const image = setup({ chat: { ...NAMED, messages: [IMAGE] } });
        await image.turn(['img-1']);
        expect(image.send).toHaveBeenCalledWith(
          'c-1',
          `${NAMED_INTRO}\n\n${HANDOFF_NOTICE}`
        );
      });

      it('never says it after the introduction', async () => {
        const { turn, send } = setup({
          chat: { ...NAMED, assistantRepliedSinceOpened: true },
        });

        await turn();
        expect(send).toHaveBeenCalledWith('c-1', ANSWER_TEXT);
      });

      it('never sends it to the model', async () => {
        const { turn, reply } = setup({
          chat: {
            ...FIRST,
            customer: {
              sabaFullName: 'Pedro Gómez',
              profileName: 'María José',
            },
          },
          reply: vi
            .fn(async (): Promise<ModelReply> => ANSWER)
            .mockResolvedValueOnce(SEARCH),
        });

        await turn();
        const sent = JSON.stringify(vi.mocked(reply).mock.calls);
        expect(sent).not.toMatch(/Pedro|María|Gómez/);
      });
    });

    describe('one emoji per message', () => {
      it("drops the model's emoji when the 🤖 goes with it", async () => {
        const { turn, send } = setup({
          chat: FIRST,
          reply: vi.fn(
            async (): Promise<ModelReply> => ({
              ...ANSWER,
              text: '¡Muy bien, gracias! 😊 Catia queda en la Av. Sucre.',
            })
          ),
        });

        await turn();
        expect(send).toHaveBeenCalledWith(
          'c-1',
          `${INTRO}\n\n¡Muy bien, gracias! Catia queda en la Av. Sucre.`
        );
      });

      it('sends the courtesy the model wrote as is, before the data', async () => {
        const courtesy = '¡Muy bien, gracias! Sí, tenemos la SBR 150.';
        const { turn, send } = setup({
          reply: vi.fn(
            async (): Promise<ModelReply> => ({ ...ANSWER, text: courtesy })
          ),
        });

        await turn();
        expect(send).toHaveBeenCalledWith('c-1', courtesy);
      });

      it('keeps the first of the emoji the model wrote later in the chat', async () => {
        const { turn, send } = setup({
          reply: vi.fn(
            async (): Promise<ModelReply> => ({
              ...ANSWER,
              text: '¡Claro! 😊 Sí, la tenemos 🏍️🔥',
            })
          ),
        });

        await turn();
        expect(send).toHaveBeenCalledWith('c-1', '¡Claro! 😊 Sí, la tenemos');
      });
    });
  });

  describe('the welcome', () => {
    const WELCOMES = variantsOf('welcome');
    const greetingChat = (...bodies: string[]): ChannelChat => ({
      ...CHAT,
      messages: bodies.map((body, i) => ({
        id: `in-${i + 1}`,
        source: 'customer',
        type: 'text',
        body,
        status: null,
      })),
    });
    const greetingOnly = vi.fn(
      async (): Promise<ModelReply> => ({
        kind: 'fixed',
        reply: 'greeting',
        model: 'claude-sonnet-5-5',
        usage: USAGE,
      })
    );
    const buttons = (body: string): InteractiveMessage => ({
      kind: 'buttons',
      body,
      buttons: WELCOME_OPTIONS,
    });

    it('answers a batch of greetings from the list once, with buttons and without the model', async () => {
      const { turn, reply, send, sendInteractive, record, showTyping } = setup({
        chat: greetingChat('holaaa 👋', 'info'),
      });

      expect(await turn()).toBe('answered');
      expect(reply).not.toHaveBeenCalled();
      expect(showTyping).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
      expect(sendInteractive).toHaveBeenCalledTimes(1);
      expect(sendInteractive).toHaveBeenCalledWith(
        'c-1',
        buttons(WELCOMES[0] ?? '')
      );
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'answered',
          reason: 'greeting',
          sentMessageId: 'out-1',
          fixedText: { text: 'welcome', variant: 1 },
          decidedBy: 'list',
          fellBackToText: false,
          model: null,
          usage: null,
        })
      );
    });

    it('sends it when the model says the customer only greets or asks for help', async () => {
      const { turn, sendInteractive, record } = setup({ reply: greetingOnly });

      expect(await turn()).toBe('answered');
      expect(sendInteractive).toHaveBeenCalledWith(
        'c-1',
        buttons(WELCOMES[0] ?? '')
      );
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: 'greeting',
          decidedBy: 'model',
          usage: USAGE,
        })
      );
    });

    it('answers the question when a greeting comes with one', async () => {
      const { turn, reply, sendInteractive, send } = setup({
        chat: greetingChat('hola', '¿dónde queda Catia?'),
      });

      expect(await turn()).toBe('answered');
      expect(reply).toHaveBeenCalled();
      expect(sendInteractive).not.toHaveBeenCalled();
      expect(send).toHaveBeenCalledWith('c-1', ANSWER_TEXT);
    });

    it('goes in one message with the introduction on the first reply of the chat', async () => {
      const { turn, sendInteractive } = setup({
        chat: { ...greetingChat('hola'), assistantRepliedSinceOpened: false },
      });

      await turn(['in-1']);
      expect(sendInteractive).toHaveBeenCalledWith(
        'c-1',
        buttons(
          `Buenos días, te responde el asistente virtual de Saba Transporte 🤖.\n\n${WELCOMES[0]}`
        )
      );
    });

    it('never repeats the last body this chat got', async () => {
      const { turn, sendInteractive, lastFixedTextVariant } = setup({
        chat: greetingChat('hola'),
        lastFixedTextVariant: vi.fn(async () => 1),
      });

      await turn(['in-1']);
      expect(lastFixedTextVariant).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'welcome', since: OPENED_AT })
      );
      expect(sendInteractive).toHaveBeenCalledWith(
        'c-1',
        buttons(WELCOMES[1] ?? '')
      );
    });

    it('goes as text with the line of options when WhatsApp rejects the buttons', async () => {
      const { turn, send, record, requestHandoff } = setup({
        chat: greetingChat('hola'),
        sendInteractive: vi.fn(
          async (): Promise<InteractiveSendResult> => ({
            status: 'rejected',
            detail: 'Meta 131009',
          })
        ),
        send: vi.fn(async () => ({ id: 'out-2' })),
      });

      expect(await turn(['in-1'])).toBe('answered');
      expect(send).toHaveBeenCalledWith(
        'c-1',
        welcomeAsText(WELCOMES[0] ?? '', true)
      );
      expect(requestHandoff).not.toHaveBeenCalled();
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'answered',
          sentMessageId: 'out-2',
          fellBackToText: true,
          decidedBy: 'list',
          errorDetail: expect.stringContaining('Meta 131009'),
        })
      );
    });

    it('leaves "Hablar con asesor" out of the buttons and the line with the advisor button off', async () => {
      const { turn, sendInteractive } = setup({
        chat: greetingChat('hola'),
        advisorButton: false,
      });

      expect(await turn()).toBe('answered');
      expect(sendInteractive).toHaveBeenCalledWith('c-1', {
        kind: 'buttons',
        body: WELCOMES[0] ?? '',
        buttons: welcomeOptions(false),
      });

      const rejected = setup({
        chat: greetingChat('hola'),
        advisorButton: false,
        sendInteractive: vi.fn(
          async (): Promise<InteractiveSendResult> => ({
            status: 'rejected',
            detail: 'Meta 131009',
          })
        ),
      });
      expect(await rejected.turn(['in-1'])).toBe('answered');
      expect(rejected.send).toHaveBeenCalledWith(
        'c-1',
        welcomeAsText(WELCOMES[0] ?? '', false)
      );
    });

    it('still hands over on "Hablar con asesor" written with the advisor button off', async () => {
      const { turn, reply, requestHandoff } = setup({
        chat: greetingChat('hablar con asesor'),
        advisorButton: false,
      });

      expect(await turn()).toBe('handoff');
      expect(reply).not.toHaveBeenCalled();
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'customer_requested');
    });

    it('still hands over on a tap on an older welcome with the advisor button off', async () => {
      const { turn, reply, requestHandoff } = setup({
        chat: { ...CHAT, messages: [ADVISOR_TAP] },
        advisorButton: false,
      });

      expect(await turn(['tap-1'])).toBe('handoff');
      expect(reply).not.toHaveBeenCalled();
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'customer_requested');
    });

    it('hands over when not even the text goes out', async () => {
      const { turn, requestHandoff } = setup({
        chat: greetingChat('hola'),
        sendInteractive: vi.fn(
          async (): Promise<InteractiveSendResult> => ({
            status: 'rejected',
            detail: 'Meta 131009',
          })
        ),
        send: vi
          .fn(async (_id: string, _body: string) => ({ id: 'out-2' }))
          .mockRejectedValueOnce(new Error('Meta 500')),
      });

      expect(await turn(['in-1'])).toBe('handoff');
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
    });

    it('does not retry as text when the send failed for another reason: it may have gone out', async () => {
      const send = vi.fn(async (_id: string, _body: string) => ({
        id: 'out-2',
      }));
      const { turn, requestHandoff, record } = setup({
        chat: greetingChat('hola'),
        sendInteractive: vi.fn(async (): Promise<InteractiveSendResult> => {
          throw new Error('timeout');
        }),
        send,
      });

      expect(await turn(['in-1'])).toBe('handoff');
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          errorDetail: expect.stringContaining('timeout'),
        })
      );
    });
  });

  describe('taps', () => {
    it('hands over at once with customer_requested on "Hablar con asesor", with the general notice', async () => {
      const { turn, reply, requestHandoff, send, record, showTyping } = setup({
        chat: { ...CHAT, messages: [ADVISOR_TAP] },
      });

      expect(await turn(['tap-1'])).toBe('handoff');
      expect(reply).not.toHaveBeenCalled();
      expect(showTyping).not.toHaveBeenCalled();
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'customer_requested');
      expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'handoff',
          reason: 'customer_requested',
          fixedText: { text: 'handoff_notice', variant: 1 },
          model: null,
        })
      );
    });

    it('takes "hablar con asesor" written as is like the tap', async () => {
      const { turn, reply, requestHandoff } = setup({
        chat: {
          ...CHAT,
          messages: [
            {
              id: 'in-1',
              source: 'customer',
              type: 'text',
              body: 'hablar con asesor',
              status: null,
            },
          ],
        },
      });

      expect(await turn(['in-1'])).toBe('handoff');
      expect(reply).not.toHaveBeenCalled();
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'customer_requested');
    });

    it('hands over on "Hablar con asesor" even with other messages in the batch', async () => {
      const { turn, reply, requestHandoff } = setup({
        chat: { ...CHAT, messages: [...CHAT.messages, ADVISOR_TAP] },
      });

      expect(await turn(['in-1', 'in-2', 'tap-1'])).toBe('handoff');
      expect(reply).not.toHaveBeenCalled();
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'customer_requested');
    });

    it('passes any other tap to the model as its title, not as non_text', async () => {
      const { turn, reply, requestHandoff } = setup({
        chat: { ...CHAT, messages: [OTHER_TAP] },
      });

      expect(await turn(['tap-1'])).toBe('answered');
      expect(requestHandoff).not.toHaveBeenCalled();
      expect(vi.mocked(reply).mock.calls[0]?.[0].turns).toEqual([
        { role: 'user', content: 'Ver ofertas' },
      ]);
    });

    it('stays silent on a tap while a person has the chat', async () => {
      const { turn, requestHandoff, send } = setup({
        chat: { ...CHAT, assigned: true, messages: [ADVISOR_TAP] },
      });

      expect(await turn(['tap-1'])).toBe('ignored');
      expect(requestHandoff).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    });

    it("stays silent on a tap once the day's limit is reached", async () => {
      const { turn, requestHandoff, send } = setup({
        chat: { ...CHAT, messages: [ADVISOR_TAP] },
        countReplies: vi.fn(async () => 5),
        limits: { dailyReplyLimit: 5 },
      });

      expect(await turn(['tap-1'])).toBe('daily_limit');
      expect(requestHandoff).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    });
  });

  it('hands over a message that is not text without asking the model', async () => {
    const { turn, reply, requestHandoff, showTyping } = setup({
      chat: { ...CHAT, messages: [IMAGE] },
    });

    expect(await turn(['img-1'])).toBe('handoff');
    expect(reply).not.toHaveBeenCalled();
    expect(showTyping).not.toHaveBeenCalled();
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'non_text');
  });

  it('hands over a batch with an image among the texts', async () => {
    const { turn, reply, requestHandoff, record } = setup({
      chat: { ...CHAT, messages: [...CHAT.messages, IMAGE] },
    });

    expect(await turn(['in-1', 'in-2', 'img-1'])).toBe('handoff');
    expect(reply).not.toHaveBeenCalled();
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'non_text');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ inboundMessageIds: ['in-1', 'in-2', 'img-1'] })
    );
  });

  it('shows it is typing before asking the model', async () => {
    const order: string[] = [];
    const { turn, showTyping } = setup({
      reply: vi.fn(async (): Promise<ModelReply> => {
        order.push('model');
        return ANSWER;
      }),
    });
    showTyping.mockImplementation(async () => {
      order.push('typing');
    });

    await turn();

    expect(showTyping).toHaveBeenCalledWith('c-1');
    expect(order).toEqual(['typing', 'model']);
  });

  it('sends no notice if the chat could not be marked', async () => {
    const { turn, send, requestHandoff } = setup({
      stores: { stores: null, misconfigured: true },
    });
    requestHandoff.mockRejectedValue(new Error('base caída'));

    await expect(turn()).rejects.toThrow('base caída');
    expect(send).not.toHaveBeenCalled();
  });

  it('hands over with error when Saba rejects the assistant key', async () => {
    const { turn, reply, requestHandoff } = setup({
      stores: { stores: null, misconfigured: true },
    });

    expect(await turn()).toBe('handoff');
    expect(reply).not.toHaveBeenCalled();
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
  });

  it.each([true, false])(
    'never sends a reply cut at the output cap (simple replies %s)',
    async (simpleReplies) => {
      const { turn, reply, send, record } = setup({
        simpleReplies,
        reply: vi.fn(async (): Promise<ModelReply> => {
          throw new ModelUnavailableError('truncated', 'tope de salida', {
            model: 'claude-sonnet-5-5',
            usage: USAGE,
          });
        }),
      });

      expect(await turn()).toBe('handoff');
      expect(reply).toHaveBeenCalledWith(
        expect.objectContaining({ simpleReplies })
      );
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'handoff',
          reason: 'error',
          errorDetail: 'truncated: tope de salida',
          usage: USAGE,
        })
      );
    }
  );

  it('hands over with error on a refusal, keeping the tokens billed', async () => {
    const { turn, send, record } = setup({
      reply: vi.fn(async (): Promise<ModelReply> => {
        throw new ModelUnavailableError('refusal', 'se negó', {
          model: 'claude-sonnet-5-5',
          usage: USAGE,
        });
      }),
    });

    expect(await turn()).toBe('handoff');
    expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'handoff',
        reason: 'error',
        errorDetail: 'refusal: se negó',
        usage: USAGE,
      })
    );
  });

  it('marks the chat for a person even if the notice cannot be sent', async () => {
    const send = vi.fn(async (): Promise<{ id: string }> => {
      throw new Error('Meta rechazó el envío');
    });
    const { turn, requestHandoff, record } = setup({ send });

    expect(await turn()).toBe('handoff');
    expect(requestHandoff).toHaveBeenCalledWith('c-1', 'error');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'handoff',
        reason: 'error',
        sentMessageId: null,
        usage: USAGE,
      })
    );
  });

  it('never logs a reply that went out as failed', async () => {
    const record = vi.fn(async (): Promise<void> => {
      throw new Error('base caída');
    });
    const { turn, send } = setup({ record });

    await expect(turn()).rejects.toThrow('base caída');
    expect(send).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
  });

  describe('reply limits', () => {
    /** Replies today (no conversation) and to this contact in the last 24 h. */
    function counting(today: number, contact: number) {
      return vi.fn(
        async ({ conversationId }: { since: Date; conversationId?: string }) =>
          conversationId ? contact : today
      );
    }

    it('counts today from midnight in Venezuela and the contact over 24 h', async () => {
      const countReplies = counting(0, 0);
      const { turn } = setup({ countReplies });

      expect(await turn()).toBe('answered');
      // NOW is 11:00 in Caracas.
      expect(countReplies).toHaveBeenCalledWith({
        since: new Date('2026-10-21T04:00:00Z'),
      });
      expect(countReplies).toHaveBeenCalledWith({
        since: new Date('2026-10-20T15:00:00Z'),
        conversationId: 'c-1',
      });
    });

    it('answers the contact one below the limit', async () => {
      const { turn } = setup({
        countReplies: counting(0, 19),
        limits: { perContactDailyLimit: 20 },
      });

      expect(await turn()).toBe('answered');
    });

    it('hands over with limit_reached once the contact got its replies', async () => {
      const { turn, reply, send, requestHandoff, record } = setup({
        countReplies: counting(0, 20),
        limits: { perContactDailyLimit: 20 },
      });

      expect(await turn()).toBe('handoff');
      expect(reply).not.toHaveBeenCalled();
      expect(requestHandoff).toHaveBeenCalledWith('c-1', 'limit_reached');
      expect(send).toHaveBeenCalledWith('c-1', HANDOFF_NOTICE);
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'handoff',
          reason: 'limit_reached',
          createdAt: NOW,
        })
      );
    });

    it("stays silent once the day's limit is reached: no notice, no handoff, no run", async () => {
      const { turn, reply, send, requestHandoff, record } = setup({
        countReplies: counting(300, 0),
        limits: { dailyReplyLimit: 300 },
      });

      expect(await turn()).toBe('daily_limit');
      expect(reply).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
      expect(requestHandoff).not.toHaveBeenCalled();
      expect(record).not.toHaveBeenCalled();
    });

    it("the day's limit wins over the contact's: it never sends a notice", async () => {
      const { turn, send } = setup({
        countReplies: counting(300, 20),
        limits: { dailyReplyLimit: 300, perContactDailyLimit: 20 },
      });

      expect(await turn()).toBe('daily_limit');
      expect(send).not.toHaveBeenCalled();
    });

    it("stays silent for a message that is not text too once the day's limit is reached", async () => {
      const { turn, send } = setup({
        chat: { ...CHAT, messages: [IMAGE] },
        countReplies: counting(300, 0),
        limits: { dailyReplyLimit: 300 },
      });

      expect(await turn(['img-1'])).toBe('daily_limit');
      expect(send).not.toHaveBeenCalled();
    });
  });

  describe('fixed text variations', () => {
    const fixed = (reply: FixedReply): ModelReply => ({
      kind: 'fixed',
      reply,
      model: 'claude-sonnet-5-5',
      usage: USAGE,
    });
    const handoff = (reason: 'out_of_stock' | 'customer_requested') =>
      vi.fn(
        async (): Promise<ModelReply> => ({
          kind: 'handoff',
          reason,
          model: 'claude-sonnet-5-5',
          usage: USAGE,
        })
      );

    it('never repeats the closing this chat got last since it opened', async () => {
      for (const [last, random, expected] of [
        [1, 0, 2],
        [2, 0, 1],
        [1, 0.99, 3],
        [3, 0.99, 2],
      ] as const) {
        const { turn, send, record, lastFixedTextVariant } = setup({
          reply: vi.fn(async () => fixed('closing')),
          lastFixedTextVariant: vi.fn(async () => last),
          random,
        });

        await turn();
        expect(lastFixedTextVariant).toHaveBeenCalledWith({
          conversationId: 'c-1',
          text: 'closing',
          since: OPENED_AT,
        });
        expect(send).toHaveBeenCalledWith(
          'c-1',
          variantsOf('closing')[expected - 1]
        );
        expect(record).toHaveBeenCalledWith(
          expect.objectContaining({
            outcome: 'answered',
            fixedText: { text: 'closing', variant: expected },
          })
        );
      }
    });

    it('records which handoff notice went out, by reason', async () => {
      const general = setup({
        reply: handoff('customer_requested'),
        lastFixedTextVariant: vi.fn(async () => 1),
      });
      await general.turn();
      expect(general.lastFixedTextVariant).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'handoff_notice' })
      );
      expect(general.send).toHaveBeenCalledWith(
        'c-1',
        variantsOf('handoff_notice')[1]
      );
      expect(general.record).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: 'handoff',
          fixedText: { text: 'handoff_notice', variant: 2 },
        })
      );

      const stock = setup({ reply: handoff('out_of_stock') });
      await stock.turn();
      expect(stock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          fixedText: { text: 'out_of_stock_notice', variant: 1 },
        })
      );
    });

    it('records the prices text that replaced an answer with an amount', async () => {
      const { turn, record } = setup({
        reply: vi.fn(
          async (): Promise<ModelReply> => ({ ...ANSWER, text: 'Cuesta $900' })
        ),
      });

      await turn();
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ fixedText: { text: 'pricing', variant: 1 } })
      );
    });

    it('records no fixed text for what the model wrote', async () => {
      const { turn, record, lastFixedTextVariant } = setup();

      await turn();
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ fixedText: null })
      );
      expect(lastFixedTextVariant).not.toHaveBeenCalled();
    });

    it('records no fixed text when the handoff notice did not go out', async () => {
      const { turn, record } = setup({
        reply: handoff('customer_requested'),
        send: vi.fn(async () => {
          throw new Error('Meta 500');
        }),
      });

      expect(await turn()).toBe('handoff');
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ sentMessageId: null, fixedText: null })
      );
    });
  });
});

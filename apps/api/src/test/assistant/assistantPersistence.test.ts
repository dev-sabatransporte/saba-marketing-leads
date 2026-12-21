import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_ASSISTANT_SETTINGS } from '../../modules/assistant/domain/AssistantSettings';
import {
  assistantRuns,
  assistantSettings,
} from '../../modules/assistant/infrastructure/persistence/assistant.schema';
import { DrizzleAssistantRunsRepository } from '../../modules/assistant/infrastructure/persistence/DrizzleAssistantRunsRepository';
import { DrizzleAssistantSettingsRepository } from '../../modules/assistant/infrastructure/persistence/DrizzleAssistantSettingsRepository';
import { closeTestDb, getTestDb, resetDatabase } from '../support/testDatabase';

describe('assistant persistence (against Postgres)', () => {
  afterAll(async () => {
    await closeTestDb();
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  it('reads the settings row, and stays off if the row is missing', async () => {
    const settings = new DrizzleAssistantSettingsRepository(getTestDb());
    expect(await settings.get()).toEqual(DEFAULT_ASSISTANT_SETTINGS);
    expect(DEFAULT_ASSISTANT_SETTINGS.enabled).toBe(false);

    await getTestDb()
      .insert(assistantSettings)
      .values({ enabled: true, debounceSeconds: 5 });

    expect(await settings.get()).toEqual({
      ...DEFAULT_ASSISTANT_SETTINGS,
      enabled: true,
      debounceSeconds: 5,
    });
  });

  it('starts with simple replies on, and reads them switched off', async () => {
    const settings = new DrizzleAssistantSettingsRepository(getTestDb());
    expect(DEFAULT_ASSISTANT_SETTINGS.simpleReplies).toBe(true);

    await getTestDb().insert(assistantSettings).values({});
    expect((await settings.get()).simpleReplies).toBe(true);

    await getTestDb().update(assistantSettings).set({ simpleReplies: false });
    expect((await settings.get()).simpleReplies).toBe(false);
  });

  it('two saves from the same read each keep only what they changed', async () => {
    const settings = new DrizzleAssistantSettingsRepository(getTestDb());
    const stale = DEFAULT_ASSISTANT_SETTINGS;
    const at = new Date('2026-10-21T15:00:00Z');

    await settings.save({ ...stale, enabled: true }, ['enabled'], {
      changedBy: { id: '22222222-2222-2222-2222-222222222222', name: 'Ana' },
      changedAt: at,
    });
    await settings.save(
      { ...stale, dailyReplyLimit: 150 },
      ['dailyReplyLimit'],
      {
        changedBy: { id: '33333333-3333-3333-3333-333333333333', name: 'Luis' },
        changedAt: at,
      }
    );

    const saved = await settings.getWithChanges();
    expect(saved.settings).toMatchObject({
      enabled: true,
      dailyReplyLimit: 150,
    });
    expect(saved.changes.enabled?.changedBy.name).toBe('Ana');
    expect(saved.changes.dailyReplyLimit?.changedBy.name).toBe('Luis');
  });

  it('starts with the advisor button on, and reads it switched off', async () => {
    const settings = new DrizzleAssistantSettingsRepository(getTestDb());
    expect(DEFAULT_ASSISTANT_SETTINGS.advisorButton).toBe(true);

    await getTestDb().insert(assistantSettings).values({});
    expect((await settings.get()).advisorButton).toBe(true);

    await getTestDb().update(assistantSettings).set({ advisorButton: false });
    expect((await settings.get()).advisorButton).toBe(false);
  });

  it('allows a single settings row', async () => {
    await getTestDb().insert(assistantSettings).values({});
    await expect(
      getTestDb().insert(assistantSettings).values({ id: 2 })
    ).rejects.toThrow();
  });

  it('records a turn with its messages, model, tokens, tools and latency', async () => {
    const conversationId = crypto.randomUUID();
    const inboundId = crypto.randomUUID();
    const sentId = crypto.randomUUID();

    await new DrizzleAssistantRunsRepository(getTestDb()).record({
      conversationId,
      inboundMessageIds: [inboundId],
      sentMessageId: sentId,
      outcome: 'answered',
      reason: null,
      errorDetail: null,
      model: 'claude-sonnet-5-5',
      usage: {
        inputTokens: 120,
        outputTokens: 40,
        cacheReadTokens: 900,
        cacheWriteTokens: 0,
      },
      toolCalls: [
        { tool: 'search_products', query: 'bera 150', resultCount: 2 },
        { tool: 'search_products', query: 'bera', resultCount: null },
      ],
      fixedText: null,
      latencyMs: 1500,
      createdAt: new Date('2026-10-21T15:00:00Z'),
    });

    const [run] = await getTestDb().select().from(assistantRuns);
    expect(run).toMatchObject({
      conversationId,
      inboundMessageIds: [inboundId],
      sentMessageId: sentId,
      outcome: 'answered',
      model: 'claude-sonnet-5-5',
      inputTokens: 120,
      outputTokens: 40,
      cacheReadTokens: 900,
      cacheWriteTokens: 0,
      toolCalls: [
        { tool: 'search_products', query: 'bera 150', resultCount: 2 },
        { tool: 'search_products', query: 'bera', resultCount: null },
      ],
      latencyMs: 1500,
      createdAt: new Date('2026-10-21T15:00:00Z'),
    });
  });

  it('counts the replies since a moment, overall or for one conversation', async () => {
    const runs = new DrizzleAssistantRunsRepository(getTestDb());
    const mine = crypto.randomUUID();
    const other = crypto.randomUUID();
    const run = (
      conversationId: string,
      outcome: 'answered' | 'handoff' | 'error',
      createdAt: string
    ) =>
      runs.record({
        conversationId,
        inboundMessageIds: [crypto.randomUUID()],
        sentMessageId: null,
        outcome,
        reason: null,
        errorDetail: null,
        model: null,
        usage: null,
        toolCalls: [],
        fixedText: null,
        latencyMs: 10,
        createdAt: new Date(createdAt),
      });
    await run(mine, 'answered', '2026-10-21T09:59:59Z');
    await run(mine, 'answered', '2026-10-21T10:00:00Z');
    await run(mine, 'answered', '2026-10-21T12:00:00Z');
    await run(mine, 'handoff', '2026-10-21T12:00:00Z');
    await run(mine, 'error', '2026-10-21T12:00:00Z');
    await run(other, 'answered', '2026-10-21T13:00:00Z');

    const since = new Date('2026-10-21T10:00:00Z');
    expect(await runs.countReplies({ since })).toBe(3);
    expect(await runs.countReplies({ since, conversationId: mine })).toBe(2);
  });

  it('finds the last variation of a fixed text a chat got since a moment', async () => {
    const runs = new DrizzleAssistantRunsRepository(getTestDb());
    const mine = crypto.randomUUID();
    const other = crypto.randomUUID();
    const sent = (
      conversationId: string,
      fixedText: { text: 'closing' | 'handoff_notice'; variant: number } | null,
      createdAt: string
    ) =>
      runs.record({
        conversationId,
        inboundMessageIds: [crypto.randomUUID()],
        sentMessageId: crypto.randomUUID(),
        outcome: 'answered',
        reason: null,
        errorDetail: null,
        model: null,
        usage: null,
        toolCalls: [],
        fixedText,
        latencyMs: 10,
        createdAt: new Date(createdAt),
      });
    await sent(mine, { text: 'closing', variant: 3 }, '2026-10-21T09:00:00Z');
    await sent(mine, { text: 'closing', variant: 1 }, '2026-10-21T11:00:00Z');
    await sent(mine, { text: 'closing', variant: 2 }, '2026-10-21T12:00:00Z');
    await sent(
      mine,
      { text: 'handoff_notice', variant: 1 },
      '2026-10-21T13:00:00Z'
    );
    await sent(mine, null, '2026-10-21T14:00:00Z');
    await sent(other, { text: 'closing', variant: 3 }, '2026-10-21T15:00:00Z');

    const last = (since: string, text: 'closing' | 'pricing' = 'closing') =>
      runs.lastFixedTextVariant({
        conversationId: mine,
        text,
        since: new Date(since),
      });
    expect(await last('2026-10-21T10:00:00Z')).toBe(2);
    // Reopened after it: the count starts again.
    expect(await last('2026-10-21T12:30:00Z')).toBeNull();
    expect(await last('2026-10-21T10:00:00Z', 'pricing')).toBeNull();

    const [stored] = await getTestDb()
      .select({
        fixedText: assistantRuns.fixedText,
        fixedTextVariant: assistantRuns.fixedTextVariant,
      })
      .from(assistantRuns)
      .limit(1);
    expect(stored).toEqual({ fixedText: 'closing', fixedTextVariant: 3 });
  });

  it('knows whether a chat got similar motos for a product since a moment', async () => {
    const runs = new DrizzleAssistantRunsRepository(getTestDb());
    const mine = crypto.randomUUID();
    const other = crypto.randomUUID();
    const turn = (
      conversationId: string,
      outcome: 'answered' | 'handoff',
      outOfStockProduct: string | null,
      createdAt: string
    ) =>
      runs.record({
        conversationId,
        inboundMessageIds: [crypto.randomUUID()],
        sentMessageId: crypto.randomUUID(),
        outcome,
        reason: outcome === 'handoff' ? 'out_of_stock' : null,
        errorDetail: null,
        model: null,
        usage: null,
        toolCalls: [],
        fixedText: null,
        outOfStockProduct,
        latencyMs: 10,
        createdAt: new Date(createdAt),
      });
    await turn(mine, 'answered', 'Bera Cobra 200', '2026-10-21T11:00:00Z');
    await turn(mine, 'handoff', 'Vento Crossmax 250', '2026-10-21T12:00:00Z');
    await turn(other, 'answered', 'Empire Horse 150', '2026-10-21T12:00:00Z');

    const offered = (product: string, since = '2026-10-21T10:00:00Z') =>
      runs.offeredSimilarMotos({
        conversationId: mine,
        product,
        since: new Date(since),
      });
    expect(await offered('BERA COBRA 200')).toBe(true);
    // Reopened after it: they may be offered again.
    expect(await offered('Bera Cobra 200', '2026-10-21T11:30:00Z')).toBe(false);
    // Handed over, not offered.
    expect(await offered('Vento Crossmax 250')).toBe(false);
    expect(await offered('Empire Horse 150')).toBe(false);
  });

  it('never stores a fixed text without its variation', async () => {
    await expect(
      getTestDb().insert(assistantRuns).values({
        conversationId: crypto.randomUUID(),
        inboundMessageIds: [],
        outcome: 'answered',
        latencyMs: 1,
        fixedText: 'closing',
      })
    ).rejects.toThrow();
  });
});

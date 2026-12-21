import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { type ToolCall, WELCOME_DECIDERS } from '../../domain/AssistantRun';

/** Who changed each setting and when, as stored: a Saba profile and an ISO date. */
export type StoredSettingChanges = Partial<
  Record<string, { changedBy: { id: string; name: string }; changedAt: string }>
>;

/**
 * A single row (`id = 1`): the assistant's switch and limits. Read on every
 * turn, so a change applies without restarting. Starts off.
 */
export const assistantSettings = pgTable(
  'assistant_settings',
  {
    id: integer('id').primaryKey().default(1),
    enabled: boolean('enabled').notNull().default(false),
    perContactDailyLimit: integer('per_contact_daily_limit')
      .notNull()
      .default(20),
    debounceSeconds: integer('debounce_seconds').notNull().default(8),
    maxWaitSeconds: integer('max_wait_seconds').notNull().default(30),
    dailyReplyLimit: integer('daily_reply_limit').notNull().default(300),
    simpleReplies: boolean('simple_replies').notNull().default(true),
    advisorButton: boolean('advisor_button').notNull().default(true),
    // Per setting, the last change. Saba's name is kept: its profiles cannot be
    // read from here to resolve the id later.
    changes: jsonb('changes')
      .$type<StoredSettingChanges>()
      .notNull()
      .default({}),
    // A Saba `profiles` id, without FK: the table belongs to another system.
    updatedBy: uuid('updated_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [check('assistant_settings_single_row', sql`${table.id} = 1`)]
);

/**
 * One row per assistant turn: what it answered (or why not), with the model,
 * tokens and latency. Conversation and messages are WhatsApp ids, without FK:
 * those tables belong to the `whatsapp` module.
 */
export const assistantRuns = pgTable(
  'assistant_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id').notNull(),
    inboundMessageIds: uuid('inbound_message_ids').array().notNull(),
    sentMessageId: uuid('sent_message_id'),
    outcome: text('outcome', {
      enum: ['answered', 'handoff', 'error'],
    }).notNull(),
    reason: text('reason'),
    errorDetail: text('error_detail'),
    model: text('model'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    cacheReadTokens: integer('cache_read_tokens'),
    cacheWriteTokens: integer('cache_write_tokens'),
    // What it searched and how many results came back, for the "¿por qué?".
    toolCalls: jsonb('tool_calls').$type<ToolCall[]>().notNull().default([]),
    // The fixed text sent and its variation (from 1): "¿por qué?" shows it, and
    // the next one of the same text in the chat avoids repeating it.
    fixedText: text('fixed_text'),
    fixedTextVariant: integer('fixed_text_variant'),
    // The welcome: whether the greetings list or the model chose it, and
    // whether it went out as plain text because WhatsApp rejected the buttons.
    decidedBy: text('decided_by', { enum: WELCOME_DECIDERS }),
    fellBackToText: boolean('fell_back_to_text').notNull().default(false),
    // The moto without stock the turn was about: once it got similar motos,
    // asking for it again goes straight to a person.
    outOfStockProduct: text('out_of_stock_product'),
    latencyMs: integer('latency_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'assistant_runs_outcome_check',
      sql`${table.outcome} IN ('answered', 'handoff', 'error')`
    ),
    index('assistant_runs_conversation_created_idx').on(
      table.conversationId,
      table.createdAt.desc()
    ),
    index('assistant_runs_created_idx').on(table.createdAt),
    check(
      'assistant_runs_decided_by_check',
      sql`${table.decidedBy} IN ('list', 'model')`
    ),
    check(
      'assistant_runs_fixed_text_check',
      sql`(${table.fixedText} IS NULL) = (${table.fixedTextVariant} IS NULL)`
    ),
  ]
);

/**
 * The customer messages a chat is waiting to have answered, one row per
 * conversation. Lives in the database so the wait survives a restart. The
 * sweep moves `message_ids` to `claimed_ids` when `due_at` passes; messages
 * that arrive while a turn runs start the next batch, which waits for that
 * turn to finish. A claim older than the lease is taken again (the API died
 * mid-turn).
 */
export const assistantPendingReplies = pgTable(
  'assistant_pending_replies',
  {
    // A `whatsapp_conversations` id, without FK: that table belongs to `whatsapp`.
    conversationId: uuid('conversation_id').primaryKey(),
    messageIds: uuid('message_ids').array().notNull().default(sql`'{}'`),
    firstPendingAt: timestamp('first_pending_at', { withTimezone: true }),
    dueAt: timestamp('due_at', { withTimezone: true }),
    claimedIds: uuid('claimed_ids').array().notNull().default(sql`'{}'`),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
  },
  (table) => [index('assistant_pending_replies_due_idx').on(table.dueAt)]
);

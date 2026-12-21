import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  lt,
  lte,
  sql,
  sum,
} from 'drizzle-orm';
import {
  type ApiDb,
  DRIZZLE_CLIENT,
} from '../../../../infrastructure/database/drizzle.module';
import type { AssistantRunsRepositoryPort } from '../../application/ports/out/AssistantRunsRepositoryPort';
import type {
  MessageExplanation,
  NewAssistantRun,
} from '../../domain/AssistantRun';
import {
  FIXED_TEXTS,
  type FixedText,
  type FixedTextChoice,
} from '../../domain/fixedTexts';
import { isHandoffReason } from '../../domain/handoff';
import type { RunsTally } from '../../domain/weeklySummary';
import { assistantRuns } from './assistant.schema';

/** A text the code no longer has is left out rather than mislabelled. */
function toFixedTextChoice(
  text: string | null,
  variant: number | null
): FixedTextChoice | null {
  const known = FIXED_TEXTS.find((fixed) => fixed === text);
  return known && variant !== null ? { text: known, variant } : null;
}

@Injectable()
export class DrizzleAssistantRunsRepository
  implements AssistantRunsRepositoryPort
{
  constructor(@Inject(DRIZZLE_CLIENT) private readonly db: ApiDb) {}

  async record(run: NewAssistantRun): Promise<void> {
    await this.db.insert(assistantRuns).values({
      conversationId: run.conversationId,
      inboundMessageIds: run.inboundMessageIds,
      sentMessageId: run.sentMessageId,
      outcome: run.outcome,
      reason: run.reason,
      errorDetail: run.errorDetail,
      model: run.model,
      inputTokens: run.usage?.inputTokens ?? null,
      outputTokens: run.usage?.outputTokens ?? null,
      cacheReadTokens: run.usage?.cacheReadTokens ?? null,
      cacheWriteTokens: run.usage?.cacheWriteTokens ?? null,
      toolCalls: run.toolCalls,
      fixedText: run.fixedText?.text ?? null,
      fixedTextVariant: run.fixedText?.variant ?? null,
      decidedBy: run.decidedBy ?? null,
      fellBackToText: run.fellBackToText ?? false,
      outOfStockProduct: run.outOfStockProduct ?? null,
      latencyMs: run.latencyMs,
      createdAt: run.createdAt,
    });
  }

  async countReplies({
    since,
    conversationId,
  }: {
    since: Date;
    conversationId?: string;
  }): Promise<number> {
    const [row] = await this.db
      .select({ replies: count() })
      .from(assistantRuns)
      .where(
        and(
          eq(assistantRuns.outcome, 'answered'),
          gte(assistantRuns.createdAt, since),
          conversationId
            ? eq(assistantRuns.conversationId, conversationId)
            : undefined
        )
      );
    return row?.replies ?? 0;
  }

  async lastFixedTextVariant({
    conversationId,
    text,
    since,
  }: {
    conversationId: string;
    text: FixedText;
    since: Date;
  }): Promise<number | null> {
    const [row] = await this.db
      .select({ variant: assistantRuns.fixedTextVariant })
      .from(assistantRuns)
      .where(
        and(
          eq(assistantRuns.conversationId, conversationId),
          eq(assistantRuns.fixedText, text),
          gte(assistantRuns.createdAt, since)
        )
      )
      .orderBy(desc(assistantRuns.createdAt))
      .limit(1);
    return row?.variant ?? null;
  }

  async offeredSimilarMotos({
    conversationId,
    product,
    since,
  }: {
    conversationId: string;
    product: string;
    since: Date;
  }): Promise<boolean> {
    const [row] = await this.db
      .select({ id: assistantRuns.id })
      .from(assistantRuns)
      .where(
        and(
          eq(assistantRuns.conversationId, conversationId),
          eq(assistantRuns.outcome, 'answered'),
          gte(assistantRuns.createdAt, since),
          // Case aside, the same name: the builder has no case-insensitive equality.
          sql`lower(${assistantRuns.outOfStockProduct}) = lower(${product})`
        )
      )
      .limit(1);
    return !!row;
  }

  async explainSentMessage(
    messageId: string
  ): Promise<MessageExplanation | null> {
    const [row] = await this.db
      .select({
        outcome: assistantRuns.outcome,
        reason: assistantRuns.reason,
        toolCalls: assistantRuns.toolCalls,
        fixedText: assistantRuns.fixedText,
        fixedTextVariant: assistantRuns.fixedTextVariant,
        decidedBy: assistantRuns.decidedBy,
        fellBackToText: assistantRuns.fellBackToText,
      })
      .from(assistantRuns)
      .where(eq(assistantRuns.sentMessageId, messageId))
      .orderBy(desc(assistantRuns.createdAt))
      .limit(1);
    if (!row) return null;
    const { toolCalls, decidedBy, fellBackToText } = row;
    const fixedText = toFixedTextChoice(row.fixedText, row.fixedTextVariant);
    if (row.outcome === 'answered') {
      return {
        outcome: 'answered',
        toolCalls,
        fixedText,
        decidedBy,
        fellBackToText,
      };
    }
    // Only answers and handoffs send a message; a reason outside the list
    // would be an old row, shown as the generic one.
    return {
      outcome: 'handoff',
      reason: isHandoffReason(row.reason) ? row.reason : 'error',
      toolCalls,
      fixedText,
      decidedBy,
      fellBackToText,
    };
  }

  async tally({ from, to }: { from: Date; to: Date }): Promise<RunsTally> {
    const inWindow = and(
      gte(assistantRuns.createdAt, from),
      lte(assistantRuns.createdAt, to)
    );
    // One row per chat the assistant spoke in (an answer or a handoff); an
    // `error` run means a person took it while the model was answering.
    // `bool_or` in `sql`: the builder has no boolean aggregates.
    const chats = this.db
      .select({
        needsPerson:
          sql<boolean>`bool_or(${assistantRuns.outcome} <> 'answered')`.as(
            'needs_person'
          ),
      })
      .from(assistantRuns)
      .where(inWindow)
      .groupBy(assistantRuns.conversationId)
      .having(sql`bool_or(${assistantRuns.outcome} <> 'error')`)
      .as('chats');
    const [[attended], handoffs, usage] = await Promise.all([
      this.db
        .select({
          conversations: count(),
          // Builder has no FILTER clause: a count over a condition needs `sql`.
          resolvedWithoutPerson:
            sql<number>`count(*) filter (where not ${chats.needsPerson})`.mapWith(
              Number
            ),
        })
        .from(chats),
      this.db
        .select({ reason: assistantRuns.reason, count: count() })
        .from(assistantRuns)
        .where(and(inWindow, eq(assistantRuns.outcome, 'handoff')))
        .groupBy(assistantRuns.reason),
      this.db
        .select({
          model: assistantRuns.model,
          inputTokens: sum(assistantRuns.inputTokens).mapWith(Number),
          outputTokens: sum(assistantRuns.outputTokens).mapWith(Number),
          cacheReadTokens: sum(assistantRuns.cacheReadTokens).mapWith(Number),
          cacheWriteTokens: sum(assistantRuns.cacheWriteTokens).mapWith(Number),
        })
        .from(assistantRuns)
        .where(and(inWindow, isNotNull(assistantRuns.model)))
        .groupBy(assistantRuns.model),
    ]);
    return {
      conversations: attended?.conversations ?? 0,
      resolvedWithoutPerson: attended?.resolvedWithoutPerson ?? 0,
      handoffs,
      usageByModel: usage.flatMap(({ model, ...tokens }) =>
        model
          ? [
              {
                model,
                usage: {
                  inputTokens: tokens.inputTokens ?? 0,
                  outputTokens: tokens.outputTokens ?? 0,
                  cacheReadTokens: tokens.cacheReadTokens ?? 0,
                  cacheWriteTokens: tokens.cacheWriteTokens ?? 0,
                },
              },
            ]
          : []
      ),
    };
  }

  async deleteCreatedBefore(cutoff: Date): Promise<number> {
    const deleted = await this.db
      .delete(assistantRuns)
      .where(lt(assistantRuns.createdAt, cutoff))
      .returning({ id: assistantRuns.id });
    return deleted.length;
  }
}

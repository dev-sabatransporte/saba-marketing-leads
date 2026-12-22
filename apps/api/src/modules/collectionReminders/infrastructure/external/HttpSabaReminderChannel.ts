import { Injectable } from '@nestjs/common';
import type { TReminderChannelName } from '@repo/schemas';
import { z } from 'zod';
import type {
  ReminderChannelPort,
  ReminderRulePatch,
} from '../../application/ports/ReminderChannelPort';
import {
  RemindersUnavailableException,
  ReminderTestNotSentException,
  ReminderTestUnconfirmedException,
} from '../../domain/exceptions/collectionRemindersExceptions';
import type { ReminderRule } from '../../domain/ReminderRule';
import type {
  ReminderSends,
  ReminderSendsFilters,
  ReminderTotals,
  UpcomingReminders,
} from '../../domain/ReminderSends';
import { HttpSabaReminderClient, pageQuery } from './HttpSabaReminderClient';

// Saba server contract: mapped here to this repo's domain.
const channelSchema = z.object({ enabled: z.boolean() });
const ruleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  enabled: z.boolean(),
  send_hour: z.number().int(),
  send_minute: z.number().int(),
});

const channelResponse = z.object({ channel: channelSchema });
const rulesResponse = z.object({ rules: z.array(ruleSchema) });
const ruleResponse = z.object({ rule: ruleSchema });
const testResponse = z.object({ to: z.string() });

const summaryResponse = z.object({
  total: z.record(
    z.string(),
    z.object({ sent: z.number(), failed: z.number() })
  ),
});
const upcomingResponse = z.object({
  date: z.string(),
  total: z.number(),
  already_sent: z.number(),
  missing_contact: z.number(),
  upcoming: z.array(
    z.object({
      installment_id: z.string(),
      client_name: z.string().nullable(),
      recipient: z.string().nullable(),
      devices: z.number().nullish(),
      installment_number: z.number().nullable(),
      due_date: z.string().nullable(),
      message_body: z.string().nullable(),
      intro_text: z.string().nullable(),
    })
  ),
});

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function toRule(rule: z.infer<typeof ruleSchema>): ReminderRule {
  return {
    slug: rule.slug,
    label: rule.label,
    enabled: rule.enabled,
    sendTime: `${twoDigits(rule.send_hour)}:${twoDigits(rule.send_minute)}`,
  };
}

function toSabaRulePatch({
  enabled,
  sendTime,
}: ReminderRulePatch): Record<string, unknown> {
  // An undefined `enabled` is dropped when the body is serialized.
  if (sendTime === undefined) return { enabled };
  const [hour, minute] = sendTime.split(':').map(Number);
  return { enabled, send_hour: hour, send_minute: minute };
}

function isTimeout(error: unknown): boolean {
  return (
    error instanceof RemindersUnavailableException &&
    error.cause instanceof Error &&
    error.cause.name === 'TimeoutError'
  );
}

/** One channel's reminders in Saba: each channel adds its templates. */
@Injectable()
export abstract class HttpSabaReminderChannel
  extends HttpSabaReminderClient
  implements ReminderChannelPort
{
  protected abstract readonly channel: TReminderChannelName;

  /** The channel's path in Saba, e.g. `/sms`. */
  protected get path(): string {
    return `/${this.channel}`;
  }

  async setEnabled(enabled: boolean, credential: string): Promise<boolean> {
    const { channel } = await this.ask(
      credential,
      'PATCH',
      this.path,
      channelResponse,
      { enabled }
    );
    return channel.enabled;
  }

  async updateRule(
    slug: string,
    patch: ReminderRulePatch,
    credential: string
  ): Promise<ReminderRule> {
    const { rule } = await this.ask(
      credential,
      'PATCH',
      `${this.path}/rules/${slug}`,
      ruleResponse,
      toSabaRulePatch(patch)
    );
    return toRule(rule);
  }

  async sendTest(slug: string, credential: string): Promise<string> {
    const response = await this.request(
      credential,
      'POST',
      `${this.path}/templates/${slug}/test`
    ).catch((error: unknown) => {
      throw isTimeout(error)
        ? new ReminderTestUnconfirmedException(error)
        : error;
    });
    // Saba answers a plain 500 when the provider rejects the message.
    if (response.status === 500) {
      throw new ReminderTestNotSentException('HTTP 500');
    }
    return (await this.parse(response, testResponse)).to;
  }

  async readTotals(credential: string): Promise<ReminderTotals> {
    const { total } = await this.ask(
      credential,
      'GET',
      '/summary',
      summaryResponse
    );
    const totals = total[this.channel];
    if (!totals) {
      throw new RemindersUnavailableException(
        'resumen de Saba sin los totales del canal'
      );
    }
    return totals;
  }

  async listSends(
    page: number,
    filters: ReminderSendsFilters,
    credential: string
  ): Promise<ReminderSends> {
    return this.askSends(credential, `${this.path}/logs`, page, filters);
  }

  async listUpcoming(
    slug: string,
    page: number,
    credential: string
  ): Promise<UpcomingReminders> {
    const answer = await this.ask(
      credential,
      'GET',
      `${this.path}/rules/${slug}/upcoming${pageQuery(page)}`,
      upcomingResponse
    );
    return {
      date: answer.date,
      total: answer.total,
      alreadySent: answer.already_sent,
      missingContact: answer.missing_contact,
      items: answer.upcoming.map((row) => ({
        id: row.installment_id,
        clientName: row.client_name,
        recipient: row.recipient,
        devices: row.devices ?? null,
        installmentNumber: row.installment_number,
        dueDate: row.due_date,
        message: row.message_body,
        intro: row.intro_text,
      })),
    };
  }

  /** The switch and the stages, each with its own of `templates`. */
  protected async readWith<TTemplate extends { slug: string }, TTexts>(
    credential: string,
    templatesSchema: z.ZodType<{ templates: TTemplate[] }>,
    toTexts: (template: TTemplate | undefined) => TTexts
  ): Promise<{ enabled: boolean; stages: (ReminderRule & TTexts)[] }> {
    const [{ channel }, { rules }, { templates }] = await Promise.all([
      this.ask(credential, 'GET', this.path, channelResponse),
      this.ask(credential, 'GET', `${this.path}/rules`, rulesResponse),
      this.ask(credential, 'GET', `${this.path}/templates`, templatesSchema),
    ]);
    const bySlug = new Map(templates.map((saved) => [saved.slug, saved]));
    return {
      enabled: channel.enabled,
      stages: rules.map((rule) => ({
        ...toRule(rule),
        ...toTexts(bySlug.get(rule.slug)),
      })),
    };
  }
}

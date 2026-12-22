import { Inject, Injectable } from '@nestjs/common';
import {
  REMINDER_SENDS_PAGE_SIZE,
  type TReminderChannelName,
} from '@repo/schemas';
import { z } from 'zod';
import type { DomainException } from '../../../../infrastructure/errors/DomainException';
import {
  INVALID_SERVICE_KEY_CODE,
  SABA_TIMEOUT_MS,
  type SabaApiConfig,
  sabaErrorCode,
  sabaHeaders,
  sabaUrl,
} from '../../../../infrastructure/saba/sabaApi';
import type {
  ReminderChannelPort,
  ReminderRulePatch,
} from '../../application/ports/ReminderChannelPort';
import {
  ReminderChangeRejectedException,
  ReminderChannelDisabledException,
  ReminderStageNotFoundException,
  RemindersForbiddenException,
  RemindersSessionNotRecognizedException,
  RemindersUnavailableException,
  ReminderTestNoDevicesException,
  ReminderTestNotSentException,
  ReminderTestUnconfirmedException,
} from '../../domain/exceptions/collectionRemindersExceptions';
import type { ReminderRule } from '../../domain/ReminderRule';
import type {
  ReminderSends,
  ReminderTotals,
  UpcomingReminders,
} from '../../domain/ReminderSends';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';

const REMINDERS_PATH = '/collections/reminders';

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
const logsResponse = z.object({
  total: z.number(),
  logs: z.array(
    z.object({
      id: z.string(),
      client_name: z.string().nullable(),
      installment_number: z.number().nullable(),
      recipient: z.string().nullable(),
      message_body: z.string().nullable(),
      message_body_reconstructed: z.boolean(),
      status: z.enum(['sent', 'failed']),
      error: z.string().nullable(),
      created_at: z.string(),
    })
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

function pageQuery(page: number): string {
  return `?page=${page}&page_size=${REMINDER_SENDS_PAGE_SIZE}`;
}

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

async function toException(response: Response): Promise<DomainException> {
  const code = await sabaErrorCode(response);
  const cause = `HTTP ${response.status} ${code ?? ''}`.trim();
  switch (response.status) {
    case 400:
      return new ReminderChangeRejectedException(cause);
    case 401:
      return code === INVALID_SERVICE_KEY_CODE
        ? new RemindersUnavailableException('Saba rechazó la service key')
        : new RemindersSessionNotRecognizedException(cause);
    case 403:
      return code === 'channel_disabled'
        ? new ReminderChannelDisabledException(cause)
        : new RemindersForbiddenException(cause);
    case 404:
      if (code === 'no_push_devices') {
        return new ReminderTestNoDevicesException(cause);
      }
      // Without a code it is not about a stage: that Saba lacks the endpoints.
      return code
        ? new ReminderStageNotFoundException(cause)
        : new RemindersUnavailableException(cause);
    case 502:
      // Without the code it is a gateway in front of Saba, not the push provider.
      return code === 'push_rejected'
        ? new ReminderTestNotSentException(cause)
        : new RemindersUnavailableException(cause);
    default:
      return new RemindersUnavailableException(cause);
  }
}

/** The client of Saba's reminder endpoints: each channel adds its templates. */
@Injectable()
export abstract class HttpSabaReminderChannel implements ReminderChannelPort {
  protected abstract readonly channel: TReminderChannelName;

  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.Config)
    private readonly config: SabaApiConfig
  ) {}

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

  async listSends(page: number, credential: string): Promise<ReminderSends> {
    const { total, logs } = await this.ask(
      credential,
      'GET',
      `${this.path}/logs${pageQuery(page)}`,
      logsResponse
    );
    return {
      total,
      items: logs.map((log) => ({
        id: log.id,
        clientName: log.client_name,
        installmentNumber: log.installment_number,
        recipient: log.recipient,
        message: log.message_body,
        messageRebuilt: log.message_body_reconstructed,
        status: log.status,
        error: log.error,
        sentAt: log.created_at,
      })),
    };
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

  protected async ask<T>(
    credential: string,
    method: string,
    path: string,
    schema: z.ZodType<T>,
    body?: Record<string, unknown>
  ): Promise<T> {
    return this.parse(
      await this.request(credential, method, path, body),
      schema
    );
  }

  private async request(
    credential: string,
    method: string,
    path: string,
    body?: Record<string, unknown>
  ): Promise<Response> {
    const headers = sabaHeaders(this.config, { accessToken: credential });
    if (body) headers['Content-Type'] = 'application/json';
    try {
      return await fetch(sabaUrl(this.config, `${REMINDERS_PATH}${path}`), {
        method,
        headers,
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(SABA_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      throw new RemindersUnavailableException(error);
    }
  }

  private async parse<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
    if (!response.ok) throw await toException(response);
    const parsed = schema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) {
      throw new RemindersUnavailableException(
        'respuesta de Saba con otra forma'
      );
    }
    return parsed.data;
  }
}

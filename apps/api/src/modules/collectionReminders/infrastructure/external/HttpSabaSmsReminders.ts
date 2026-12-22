import { Inject, Injectable } from '@nestjs/common';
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
  SmsReminderRulePatch,
  SmsRemindersPort,
} from '../../application/ports/SmsRemindersPort';
import {
  ReminderChangeRejectedException,
  ReminderChannelDisabledException,
  ReminderStageNotFoundException,
  RemindersForbiddenException,
  RemindersSessionNotRecognizedException,
  RemindersUnavailableException,
  ReminderTestNotSentException,
  ReminderTestUnconfirmedException,
} from '../../domain/exceptions/collectionRemindersExceptions';
import type {
  SmsReminderRule,
  SmsReminders,
  SmsReminderTemplate,
} from '../../domain/SmsReminders';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';

const REMINDERS_PATH = '/collections/reminders';
const SMS = '/sms';

// Saba server contract: mapped here to this repo's domain.
const channelSchema = z.object({ enabled: z.boolean() });
const ruleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  enabled: z.boolean(),
  send_hour: z.number().int(),
  send_minute: z.number().int(),
});
const templateSchema = z.object({ slug: z.string(), body: z.string() });

const channelResponse = z.object({ channel: channelSchema });
const rulesResponse = z.object({ rules: z.array(ruleSchema) });
const ruleResponse = z.object({ rule: ruleSchema });
const templatesResponse = z.object({ templates: z.array(templateSchema) });
const templateResponse = z.object({ template: templateSchema });
const testResponse = z.object({ to: z.string() });

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function toRule(rule: z.infer<typeof ruleSchema>): SmsReminderRule {
  return {
    slug: rule.slug,
    label: rule.label,
    enabled: rule.enabled,
    sendTime: `${twoDigits(rule.send_hour)}:${twoDigits(rule.send_minute)}`,
  };
}

function toTemplate(
  template: z.infer<typeof templateSchema>
): SmsReminderTemplate {
  return { slug: template.slug, message: template.body };
}

function toSabaRulePatch({
  enabled,
  sendTime,
}: SmsReminderRulePatch): Record<string, unknown> {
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
      // Without a code it is not about a stage: that Saba lacks the endpoints.
      return code
        ? new ReminderStageNotFoundException(cause)
        : new RemindersUnavailableException(cause);
    default:
      return new RemindersUnavailableException(cause);
  }
}

@Injectable()
export class HttpSabaSmsReminders implements SmsRemindersPort {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.Config)
    private readonly config: SabaApiConfig
  ) {}

  async read(credential: string): Promise<SmsReminders> {
    const [{ channel }, { rules }, { templates }] = await Promise.all([
      this.ask(credential, 'GET', SMS, channelResponse),
      this.ask(credential, 'GET', `${SMS}/rules`, rulesResponse),
      this.ask(credential, 'GET', `${SMS}/templates`, templatesResponse),
    ]);
    const messages = new Map(templates.map(({ slug, body }) => [slug, body]));
    return {
      enabled: channel.enabled,
      stages: rules.map((rule) => ({
        ...toRule(rule),
        message: messages.get(rule.slug) ?? '',
      })),
    };
  }

  async setEnabled(enabled: boolean, credential: string): Promise<boolean> {
    const { channel } = await this.ask(
      credential,
      'PATCH',
      SMS,
      channelResponse,
      { enabled }
    );
    return channel.enabled;
  }

  async updateRule(
    slug: string,
    patch: SmsReminderRulePatch,
    credential: string
  ): Promise<SmsReminderRule> {
    const { rule } = await this.ask(
      credential,
      'PATCH',
      `${SMS}/rules/${slug}`,
      ruleResponse,
      toSabaRulePatch(patch)
    );
    return toRule(rule);
  }

  async saveTemplate(
    { slug, message }: SmsReminderTemplate,
    credential: string
  ): Promise<SmsReminderTemplate> {
    const { template } = await this.ask(
      credential,
      'PUT',
      `${SMS}/templates/${slug}`,
      templateResponse,
      { body: message }
    );
    return toTemplate(template);
  }

  async sendTest(slug: string, credential: string): Promise<string> {
    const response = await this.request(
      credential,
      'POST',
      `${SMS}/templates/${slug}/test`
    ).catch((error: unknown) => {
      throw isTimeout(error)
        ? new ReminderTestUnconfirmedException(error)
        : error;
    });
    // Saba answers a plain 500 when the SMS provider rejects the message.
    if (response.status === 500) {
      throw new ReminderTestNotSentException('HTTP 500');
    }
    return (await this.parse(response, testResponse)).to;
  }

  private async ask<T>(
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

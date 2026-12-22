import { Inject, Injectable } from '@nestjs/common';
import { REMINDER_SENDS_PAGE_SIZE } from '@repo/schemas';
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
import {
  ReminderChangeRejectedException,
  ReminderChannelDisabledException,
  ReminderStageNotFoundException,
  RemindersForbiddenException,
  RemindersSessionNotRecognizedException,
  RemindersUnavailableException,
  ReminderTestNoDevicesException,
  ReminderTestNotSentException,
} from '../../domain/exceptions/collectionRemindersExceptions';
import type {
  ReminderSends,
  ReminderSendsFilters,
} from '../../domain/ReminderSends';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';

const REMINDERS_PATH = '/collections/reminders';

// Saba server contract: mapped here to this repo's domain.
export const countsSchema = z.object({ sent: z.number(), failed: z.number() });
const logsResponse = z.object({
  total: z.number(),
  logs: z.array(
    z.object({
      id: z.string(),
      channel: z.enum(['sms', 'email', 'push']),
      application_id: z.string().nullable(),
      client_name: z.string().nullable(),
      installment_number: z.number().nullable(),
      stage_label: z.string().nullable(),
      recipient: z.string().nullable(),
      message_body: z.string().nullable(),
      message_body_reconstructed: z.boolean(),
      status: z.enum(['sent', 'failed']),
      error: z.string().nullable(),
      created_at: z.string(),
    })
  ),
});

/** Saba takes the filters by the same names. */
export function pageQuery(
  page: number,
  { from, to, status }: ReminderSendsFilters = {}
): string {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(REMINDER_SENDS_PAGE_SIZE),
  });
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  if (status) query.set('status', status);
  return `?${query}`;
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

/** Asks Saba's reminder endpoints and turns its errors into this module's. */
@Injectable()
export abstract class HttpSabaReminderClient {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.Config)
    private readonly config: SabaApiConfig
  ) {}

  protected async askSends(
    credential: string,
    path: string,
    page: number,
    filters?: ReminderSendsFilters
  ): Promise<ReminderSends> {
    const { total, logs } = await this.ask(
      credential,
      'GET',
      `${path}${pageQuery(page, filters)}`,
      logsResponse
    );
    return {
      total,
      items: logs.map((log) => ({
        id: log.id,
        channel: log.channel,
        applicationId: log.application_id,
        clientName: log.client_name,
        installmentNumber: log.installment_number,
        stageLabel: log.stage_label,
        recipient: log.recipient,
        message: log.message_body,
        messageRebuilt: log.message_body_reconstructed,
        status: log.status,
        error: log.error,
        sentAt: log.created_at,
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

  protected async request(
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

  protected async parse<T>(
    response: Response,
    schema: z.ZodType<T>
  ): Promise<T> {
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

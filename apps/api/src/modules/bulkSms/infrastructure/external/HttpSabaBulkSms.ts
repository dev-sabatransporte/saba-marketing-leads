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
import type { BulkSmsPort } from '../../application/ports/BulkSmsPort';
import type {
  BulkSmsCampaign,
  BulkSmsCampaigns,
  BulkSmsPreview,
  BulkSmsRecipients,
  BulkSmsRecipientsFilters,
  StartedBulkSms,
} from '../../domain/BulkSms';
import {
  BulkSmsCampaignNotFoundException,
  BulkSmsForbiddenException,
  BulkSmsRejectedException,
  BulkSmsSessionNotRecognizedException,
  BulkSmsStartUnconfirmedException,
  BulkSmsUnavailableException,
  BulkSmsWithoutRecipientsException,
} from '../../domain/exceptions/bulkSmsExceptions';
import { BULK_SMS_TOKENS } from '../../tokens';

const BULK_SMS_PATH = '/collections/bulk-sms';

// Saba server contract: mapped here to this repo's domain.
const previewResponse = z.object({
  total: z.number(),
  with_phone: z.number(),
  without_phone: z.number(),
  sample: z.array(
    z.object({
      application_id: z.string(),
      client_name: z.string().nullable(),
      phone: z.string().nullable(),
    })
  ),
});
const startResponse = z.object({
  campaign_id: z.string(),
  recipient_total: z.number(),
});
const campaignSchema = z.object({
  id: z.string(),
  message_body: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'failed']),
  recipient_total: z.number(),
  sent_count: z.number(),
  failed_count: z.number(),
  skipped_count: z.number(),
  error_message: z.string().nullable(),
  created_by_name: z.string().nullable(),
  created_at: z.string(),
});
const campaignsResponse = z.object({
  total: z.number(),
  campaigns: z.array(campaignSchema),
});
const recipientsResponse = z.object({
  campaign: campaignSchema,
  total: z.number(),
  recipients: z.array(
    z.object({
      id: z.string(),
      client_name: z.string().nullable(),
      phone: z.string().nullable(),
      status: z.enum(['pending', 'sent', 'failed', 'skipped']),
      error_message: z.string().nullable(),
      created_at: z.string(),
    })
  ),
});

function toCampaign(campaign: z.infer<typeof campaignSchema>): BulkSmsCampaign {
  return {
    id: campaign.id,
    message: campaign.message_body,
    status: campaign.status,
    total: campaign.recipient_total,
    sent: campaign.sent_count,
    failed: campaign.failed_count,
    skipped: campaign.skipped_count,
    error: campaign.error_message,
    createdBy: campaign.created_by_name,
    createdAt: campaign.created_at,
  };
}

function pageQuery(
  page: number,
  { status, search }: BulkSmsRecipientsFilters = {}
): string {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(REMINDER_SENDS_PAGE_SIZE),
  });
  if (status) query.set('status', status);
  if (search) query.set('search', search);
  return `?${query}`;
}

async function toException(response: Response): Promise<DomainException> {
  const code = await sabaErrorCode(response);
  const cause = `HTTP ${response.status} ${code ?? ''}`.trim();
  switch (response.status) {
    case 400:
      return new BulkSmsRejectedException(cause);
    case 401:
      return code === INVALID_SERVICE_KEY_CODE
        ? new BulkSmsUnavailableException('Saba rechazó la service key')
        : new BulkSmsSessionNotRecognizedException(cause);
    case 403:
      return new BulkSmsForbiddenException(cause);
    case 404:
      // Without a code it is not about a campaign: that Saba lacks the endpoints.
      return code
        ? new BulkSmsCampaignNotFoundException(cause)
        : new BulkSmsUnavailableException(cause);
    case 409:
      return new BulkSmsWithoutRecipientsException(cause);
    default:
      return new BulkSmsUnavailableException(cause);
  }
}

@Injectable()
export class HttpSabaBulkSms implements BulkSmsPort {
  constructor(
    @Inject(BULK_SMS_TOKENS.Config) private readonly config: SabaApiConfig
  ) {}

  async preview(credential: string): Promise<BulkSmsPreview> {
    const answer = await this.ask(credential, '/preview', previewResponse);
    return {
      total: answer.total,
      withPhone: answer.with_phone,
      withoutPhone: answer.without_phone,
      sample: answer.sample.map((customer) => ({
        applicationId: customer.application_id,
        clientName: customer.client_name,
        phone: customer.phone,
      })),
    };
  }

  async start(message: string, credential: string): Promise<StartedBulkSms> {
    let answer: z.infer<typeof startResponse>;
    try {
      answer = await this.ask(credential, '/campaigns', startResponse, {
        text: message,
      });
    } catch (error: unknown) {
      // Cut off, or answered something else: Saba may have started it already,
      // and trying again would text every customer twice.
      throw error instanceof BulkSmsUnavailableException
        ? new BulkSmsStartUnconfirmedException(error)
        : error;
    }
    return { campaignId: answer.campaign_id, total: answer.recipient_total };
  }

  async listCampaigns(
    page: number,
    credential: string
  ): Promise<BulkSmsCampaigns> {
    const { total, campaigns } = await this.ask(
      credential,
      `/campaigns${pageQuery(page)}`,
      campaignsResponse
    );
    return { total, items: campaigns.map(toCampaign) };
  }

  async listRecipients(
    campaignId: string,
    page: number,
    filters: BulkSmsRecipientsFilters,
    credential: string
  ): Promise<BulkSmsRecipients> {
    const { campaign, total, recipients } = await this.ask(
      credential,
      `/campaigns/${campaignId}/recipients${pageQuery(page, filters)}`,
      recipientsResponse
    );
    return {
      campaign: toCampaign(campaign),
      total,
      items: recipients.map((recipient) => ({
        id: recipient.id,
        clientName: recipient.client_name,
        phone: recipient.phone,
        status: recipient.status,
        error: recipient.error_message,
        createdAt: recipient.created_at,
      })),
    };
  }

  /** GET, or POST with a `body`. */
  private async ask<T>(
    credential: string,
    path: string,
    schema: z.ZodType<T>,
    body?: Record<string, unknown>
  ): Promise<T> {
    const headers = sabaHeaders(this.config, { accessToken: credential });
    if (body) headers['Content-Type'] = 'application/json';
    let response: Response;
    try {
      response = await fetch(sabaUrl(this.config, `${BULK_SMS_PATH}${path}`), {
        method: body ? 'POST' : 'GET',
        headers,
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(SABA_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      throw new BulkSmsUnavailableException(error);
    }
    if (!response.ok) throw await toException(response);
    const parsed = schema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) {
      throw new BulkSmsUnavailableException('respuesta de Saba con otra forma');
    }
    return parsed.data;
  }
}

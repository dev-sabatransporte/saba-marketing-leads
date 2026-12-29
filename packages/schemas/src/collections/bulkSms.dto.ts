import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';
import { reminderPageQuerySchema } from './reminderSends.dto';
import { SMS_MAX_CHARS } from './smsReminders.dto';

/** What fits in each part of an SMS that needs more than one. */
const SMS_PART_CHARS = 153;

/**
 * The text as Saba sends it: no accents or symbols, and single spaces. Same
 * rule as `sanitizeSmsText` in Saba (`utils/helpers.js`), which applies it
 * again when it sends.
 */
export function sanitizeSms(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9\s.,!?;:()/_=&%#+\-@]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Segments a sanitized text is charged as. */
export function countSmsSegments(sanitized: string): number {
  if (sanitized.length <= SMS_MAX_CHARS) return sanitized ? 1 : 0;
  return Math.ceil(sanitized.length / SMS_PART_CHARS);
}

/** `GET /collections/bulk-sms/preview`: the customers with a delivered motorcycle. */
export const bulkSmsPreviewSchema = z.object({
  total: z.number().int(),
  /** They get the SMS. */
  withPhone: z.number().int(),
  /** They end up as skipped. */
  withoutPhone: z.number().int(),
  /** A few of them. */
  sample: z.array(
    z.object({
      applicationId: z.string(),
      clientName: z.string().nullable(),
      phone: z.string().nullable(),
    })
  ),
});
export type TBulkSmsPreview = z.infer<typeof bulkSmsPreviewSchema>;

/** Body of `POST /collections/bulk-sms/campaigns`; also the panel's form. Comes out sanitized. */
export const startBulkSmsSchema = z.strictObject({
  message: z
    .string()
    .overwrite(sanitizeSms)
    .min(1, 'Escribe el mensaje.')
    .max(
      SMS_MAX_CHARS,
      `El mensaje no puede pasar de ${SMS_MAX_CHARS} caracteres.`
    ),
});
export type TStartBulkSms = z.infer<typeof startBulkSmsSchema>;

export const startedBulkSmsSchema = z.object({
  campaignId: z.string(),
  total: z.number().int(),
});
export type TStartedBulkSms = z.infer<typeof startedBulkSmsSchema>;

export const bulkSmsCampaignSchema = z.object({
  id: z.string(),
  message: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'failed']),
  total: z.number().int(),
  sent: z.number().int(),
  failed: z.number().int(),
  skipped: z.number().int(),
  /** Why the whole campaign stopped. */
  error: z.string().nullable(),
  /** Name of who started it. */
  createdBy: z.string().nullable(),
  createdAt: z.string(),
});
export type TBulkSmsCampaign = z.infer<typeof bulkSmsCampaignSchema>;

/** `GET /collections/bulk-sms/campaigns`, newest first. */
export const bulkSmsCampaignsSchema = z.object({
  total: z.number().int(),
  items: z.array(bulkSmsCampaignSchema),
});
export type TBulkSmsCampaigns = z.infer<typeof bulkSmsCampaignsSchema>;

/** Path of one campaign. */
export const bulkSmsCampaignParamsSchema = z.object({
  campaignId: z.guid('Esa campaña no existe.'),
});

/** The filters of the recipients: each one is optional. */
export const bulkSmsRecipientsFiltersSchema = z.object({
  status: z.enum(['sent', 'failed', 'skipped']).optional(),
  /** In the name, the phone and the error. The top is Saba's. */
  search: z
    .string()
    .trim()
    .max(80, 'La búsqueda no puede pasar de 80 caracteres.')
    .optional(),
});
export type TBulkSmsRecipientsFilters = z.infer<
  typeof bulkSmsRecipientsFiltersSchema
>;

export const bulkSmsRecipientsQuerySchema = reminderPageQuerySchema.extend(
  bulkSmsRecipientsFiltersSchema.shape
);

export const bulkSmsRecipientSchema = z.object({
  id: z.string(),
  clientName: z.string().nullable(),
  phone: z.string().nullable(),
  status: z.enum(['pending', 'sent', 'failed', 'skipped']),
  /** Why it was not sent, as Saba or the provider said it. */
  error: z.string().nullable(),
  createdAt: z.string(),
});
export type TBulkSmsRecipient = z.infer<typeof bulkSmsRecipientSchema>;

/** `GET /collections/bulk-sms/campaigns/:campaignId/recipients`, with the campaign's progress. */
export const bulkSmsRecipientsSchema = z.object({
  campaign: bulkSmsCampaignSchema,
  total: z.number().int(),
  items: z.array(bulkSmsRecipientSchema),
});
export type TBulkSmsRecipients = z.infer<typeof bulkSmsRecipientsSchema>;

export const bulkSmsPreviewResponseSchema =
  buildSafeResponseSchema(bulkSmsPreviewSchema);
export type TBulkSmsPreviewResponse = z.infer<
  typeof bulkSmsPreviewResponseSchema
>;

export const startedBulkSmsResponseSchema =
  buildSafeResponseSchema(startedBulkSmsSchema);
export type TStartedBulkSmsResponse = z.infer<
  typeof startedBulkSmsResponseSchema
>;

export const bulkSmsCampaignsResponseSchema = buildSafeResponseSchema(
  bulkSmsCampaignsSchema
);
export type TBulkSmsCampaignsResponse = z.infer<
  typeof bulkSmsCampaignsResponseSchema
>;

export const bulkSmsRecipientsResponseSchema = buildSafeResponseSchema(
  bulkSmsRecipientsSchema
);
export type TBulkSmsRecipientsResponse = z.infer<
  typeof bulkSmsRecipientsResponseSchema
>;

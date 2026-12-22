import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';

/** Rows of a page, in the history and in the list of today's sends. */
export const SMS_SENDS_PAGE_SIZE = 20;

/** Query string of both lists. The top is Saba's. */
export const smsSendsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
});

/** SMS reminders since the first one. Saba does not log the tests. */
export const smsReminderTotalsSchema = z.object({
  sent: z.number().int(),
  failed: z.number().int(),
});
export type TSmsReminderTotals = z.infer<typeof smsReminderTotalsSchema>;

/** One reminder that already went out, or tried to. */
export const smsReminderSendSchema = z.object({
  id: z.string(),
  clientName: z.string().nullable(),
  installmentNumber: z.number().nullable(),
  message: z.string().nullable(),
  /** An old send without its text: Saba rebuilt it from today's template. */
  messageRebuilt: z.boolean(),
  status: z.enum(['sent', 'failed']),
  /** Why it failed, as the provider said it. */
  error: z.string().nullable(),
  sentAt: z.string(),
});
export type TSmsReminderSend = z.infer<typeof smsReminderSendSchema>;

/** One customer who gets today's reminder of a stage. */
export const upcomingSmsReminderSchema = z.object({
  /** Of the installment: a customer may have more than one. */
  id: z.string(),
  clientName: z.string().nullable(),
  recipient: z.string().nullable(),
  installmentNumber: z.number().nullable(),
  /** `YYYY-MM-DD`. */
  dueDate: z.string().nullable(),
  message: z.string().nullable(),
});
export type TUpcomingSmsReminder = z.infer<typeof upcomingSmsReminderSchema>;

/** `GET /collections/reminders/sms/sends`, newest first. */
export const smsReminderSendsSchema = z.object({
  total: z.number().int(),
  items: z.array(smsReminderSendSchema),
});
export type TSmsReminderSends = z.infer<typeof smsReminderSendsSchema>;

/** `GET /collections/reminders/sms/stages/:slug/upcoming`. */
export const upcomingSmsRemindersSchema = z.object({
  /** Today in Caracas, `YYYY-MM-DD`. */
  date: z.string(),
  total: z.number().int(),
  /** Left out of the list: already got it today, or have no phone. */
  alreadySent: z.number().int(),
  missingContact: z.number().int(),
  items: z.array(upcomingSmsReminderSchema),
});
export type TUpcomingSmsReminders = z.infer<typeof upcomingSmsRemindersSchema>;

export const smsReminderTotalsResponseSchema = buildSafeResponseSchema(
  smsReminderTotalsSchema
);
export type TSmsReminderTotalsResponse = z.infer<
  typeof smsReminderTotalsResponseSchema
>;

export const smsReminderSendsResponseSchema = buildSafeResponseSchema(
  smsReminderSendsSchema
);
export type TSmsReminderSendsResponse = z.infer<
  typeof smsReminderSendsResponseSchema
>;

export const upcomingSmsRemindersResponseSchema = buildSafeResponseSchema(
  upcomingSmsRemindersSchema
);
export type TUpcomingSmsRemindersResponse = z.infer<
  typeof upcomingSmsRemindersResponseSchema
>;

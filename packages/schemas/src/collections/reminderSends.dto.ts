import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';

/** Rows of a page, in the history and in the list of today's sends. */
export const REMINDER_SENDS_PAGE_SIZE = 20;

/** Query string of both lists. The top is Saba's. */
export const reminderSendsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
});

/** SMS reminders since the first one. Saba does not log the tests. */
export const smsReminderTotalsSchema = z.object({
  sent: z.number().int(),
  failed: z.number().int(),
});
export type TSmsReminderTotals = z.infer<typeof smsReminderTotalsSchema>;

/** One reminder that already went out, or tried to. */
export const reminderSendSchema = z.object({
  id: z.string(),
  clientName: z.string().nullable(),
  installmentNumber: z.number().nullable(),
  /** Only in email: Saba keeps the phones to itself. */
  recipient: z.string().nullable(),
  /** The text of the SMS or the subject of the email. */
  message: z.string().nullable(),
  /** An old send without its text: Saba rebuilt it from today's template. */
  messageRebuilt: z.boolean(),
  status: z.enum(['sent', 'failed']),
  /** Why it failed, as the provider said it. */
  error: z.string().nullable(),
  sentAt: z.string(),
});
export type TReminderSend = z.infer<typeof reminderSendSchema>;

/** One customer who gets today's reminder of a stage. */
export const upcomingReminderSchema = z.object({
  /** Of the installment: a customer may have more than one. */
  id: z.string(),
  clientName: z.string().nullable(),
  recipient: z.string().nullable(),
  installmentNumber: z.number().nullable(),
  /** `YYYY-MM-DD`. */
  dueDate: z.string().nullable(),
  /** The text of the SMS or the subject of the email. */
  message: z.string().nullable(),
  /** Only in email. */
  intro: z.string().nullable(),
});
export type TUpcomingReminder = z.infer<typeof upcomingReminderSchema>;

/** `GET /collections/reminders/:channel/sends`, newest first. */
export const reminderSendsSchema = z.object({
  total: z.number().int(),
  items: z.array(reminderSendSchema),
});
export type TReminderSends = z.infer<typeof reminderSendsSchema>;

/** `GET /collections/reminders/:channel/stages/:slug/upcoming`. */
export const upcomingRemindersSchema = z.object({
  /** Today in Caracas, `YYYY-MM-DD`. */
  date: z.string(),
  total: z.number().int(),
  /** Left out of the list: already got it today, or have no phone or email. */
  alreadySent: z.number().int(),
  missingContact: z.number().int(),
  items: z.array(upcomingReminderSchema),
});
export type TUpcomingReminders = z.infer<typeof upcomingRemindersSchema>;

export const smsReminderTotalsResponseSchema = buildSafeResponseSchema(
  smsReminderTotalsSchema
);
export type TSmsReminderTotalsResponse = z.infer<
  typeof smsReminderTotalsResponseSchema
>;

export const reminderSendsResponseSchema =
  buildSafeResponseSchema(reminderSendsSchema);
export type TReminderSendsResponse = z.infer<
  typeof reminderSendsResponseSchema
>;

export const upcomingRemindersResponseSchema = buildSafeResponseSchema(
  upcomingRemindersSchema
);
export type TUpcomingRemindersResponse = z.infer<
  typeof upcomingRemindersResponseSchema
>;

import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';
import { reminderChannelNameSchema } from './reminders.dto';

/** Rows of a page, in every list of sends. */
export const REMINDER_SENDS_PAGE_SIZE = 20;

/** Query string of the lists. The top is Saba's. */
export const reminderPageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
});

export const reminderSendStatusSchema = z.enum(['sent', 'failed']);
export type TReminderSendStatus = z.infer<typeof reminderSendStatusSchema>;

const daySchema = z.iso.date('Escribe una fecha válida.');

const sendsFiltersSchema = z.object({
  /** Days in Caracas, `YYYY-MM-DD`, both included. */
  from: daySchema.optional(),
  to: daySchema.optional(),
  status: reminderSendStatusSchema.optional(),
});
export type TReminderSendsFilters = z.infer<typeof sendsFiltersSchema>;

function isDayRange({ from, to }: TReminderSendsFilters): boolean {
  return !from || !to || from <= to;
}
const DAY_RANGE_ERROR = {
  path: ['to'],
  message: 'La fecha final no puede ser anterior a la inicial.',
};

/** The filters of the history: each one is optional. */
export const reminderSendsFiltersSchema = sendsFiltersSchema.refine(
  isDayRange,
  DAY_RANGE_ERROR
);

/** Query string of the history of a channel. */
export const reminderSendsQuerySchema = reminderPageQuerySchema
  .extend(sendsFiltersSchema.shape)
  .refine(isDayRange, DAY_RANGE_ERROR);

/** Path of one customer's sends: the id of their application in Saba. */
export const reminderApplicationParamsSchema = z.object({
  applicationId: z.guid('Esa solicitud no existe.'),
});

/** Reminders of one channel, in a period. Saba does not log the tests. */
export const reminderTotalsSchema = z.object({
  sent: z.number().int(),
  failed: z.number().int(),
});
export type TReminderTotals = z.infer<typeof reminderTotalsSchema>;

/** `GET /collections/reminders/today`: today in Caracas, per channel. */
export const remindersTodaySchema = z.object({
  sms: reminderTotalsSchema,
  email: reminderTotalsSchema,
  push: reminderTotalsSchema,
});
export type TRemindersToday = z.infer<typeof remindersTodaySchema>;

/** One reminder that already went out, or tried to. */
export const reminderSendSchema = z.object({
  id: z.string(),
  channel: reminderChannelNameSchema,
  /** Opens every send of the same customer. */
  applicationId: z.string().nullable(),
  clientName: z.string().nullable(),
  installmentNumber: z.number().nullable(),
  /** `null` if the stage no longer exists. */
  stageLabel: z.string().nullable(),
  /** Only in email: Saba keeps the phones to itself. */
  recipient: z.string().nullable(),
  /** The text of the SMS or the push, or the subject of the email. */
  message: z.string().nullable(),
  /** An old send without its text: Saba rebuilt it from today's template. */
  messageRebuilt: z.boolean(),
  status: reminderSendStatusSchema,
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
  /** Never in push. */
  recipient: z.string().nullable(),
  /** How many devices get it. Only in push. */
  devices: z.number().int().nullable(),
  installmentNumber: z.number().nullable(),
  /** `YYYY-MM-DD`. */
  dueDate: z.string().nullable(),
  /** The text of the SMS or the push, or the subject of the email. */
  message: z.string().nullable(),
  /** Only in email. */
  intro: z.string().nullable(),
});
export type TUpcomingReminder = z.infer<typeof upcomingReminderSchema>;

/**
 * `GET /collections/reminders/:channel/sends`, and of one customer in the three
 * channels `GET /collections/reminders/applications/:applicationId/sends`.
 * Newest first.
 */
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
  /** Left out of the list: already got it today, or have no phone, email or device. */
  alreadySent: z.number().int(),
  missingContact: z.number().int(),
  items: z.array(upcomingReminderSchema),
});
export type TUpcomingReminders = z.infer<typeof upcomingRemindersSchema>;

export const reminderTotalsResponseSchema =
  buildSafeResponseSchema(reminderTotalsSchema);
export type TReminderTotalsResponse = z.infer<
  typeof reminderTotalsResponseSchema
>;

export const remindersTodayResponseSchema =
  buildSafeResponseSchema(remindersTodaySchema);
export type TRemindersTodayResponse = z.infer<
  typeof remindersTodayResponseSchema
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

import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';
import { reminderChannelSchema, reminderRuleSchema } from './reminders.dto';

/** The texts of the email. Its design is Saba's, and they take no variables. */
export const emailReminderTemplateSchema = z.object({
  slug: z.string(),
  subject: z.string(),
  /** Empty, Saba sends its default text. */
  intro: z.string(),
});
export type TEmailReminderTemplate = z.infer<
  typeof emailReminderTemplateSchema
>;

export const emailReminderStageSchema = reminderRuleSchema.extend(
  emailReminderTemplateSchema.shape
);
export type TEmailReminderStage = z.infer<typeof emailReminderStageSchema>;

/** `GET /collections/reminders/email`: the whole screen, stages in Saba's order. */
export const emailRemindersSchema = reminderChannelSchema.extend({
  stages: z.array(emailReminderStageSchema),
});
export type TEmailReminders = z.infer<typeof emailRemindersSchema>;

/** Body of `PUT /collections/reminders/email/stages/:slug/template`; also the panel's form. */
export const saveEmailReminderTemplateSchema = z.strictObject({
  subject: z.string().trim().min(1, 'Escribe el asunto.'),
  intro: z.string().trim(),
});
export type TSaveEmailReminderTemplate = z.infer<
  typeof saveEmailReminderTemplateSchema
>;

/** Body of `POST /collections/reminders/email/stages/:slug/preview`: a draft, maybe half written. */
export const previewEmailReminderSchema = z.strictObject({
  subject: z.string(),
  intro: z.string(),
});
export type TPreviewEmailReminder = z.infer<typeof previewEmailReminderSchema>;

/** The draft as a customer would get it, filled with Saba's sample data. */
export const emailReminderPreviewSchema = z.object({
  subject: z.string(),
  html: z.string(),
});
export type TEmailReminderPreview = z.infer<typeof emailReminderPreviewSchema>;

export const emailRemindersResponseSchema =
  buildSafeResponseSchema(emailRemindersSchema);
export type TEmailRemindersResponse = z.infer<
  typeof emailRemindersResponseSchema
>;

export const emailReminderTemplateResponseSchema = buildSafeResponseSchema(
  emailReminderTemplateSchema
);
export type TEmailReminderTemplateResponse = z.infer<
  typeof emailReminderTemplateResponseSchema
>;

export const emailReminderPreviewResponseSchema = buildSafeResponseSchema(
  emailReminderPreviewSchema
);
export type TEmailReminderPreviewResponse = z.infer<
  typeof emailReminderPreviewResponseSchema
>;

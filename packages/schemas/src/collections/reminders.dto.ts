import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';

// What the payment reminders of every channel share. Each channel adds its
// templates in its own file.

/** The channels with a screen in the panel, as they go in the path. */
export const reminderChannelNameSchema = z.enum(['sms', 'email', 'push']);
export type TReminderChannelName = z.infer<typeof reminderChannelNameSchema>;

/** Fills a template with the sample data of its channel; never clips it. */
export function fillReminder(
  text: string,
  variables: Record<string, string>
): string {
  return Object.entries(variables).reduce(
    (filled, [variable, sample]) => filled.split(variable).join(sample),
    text.trim()
  );
}

/** The channels whose screen shows how many went out since the first one. */
export type TReminderTotalsChannel = Exclude<TReminderChannelName, 'email'>;

const sendTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escribe una hora válida.');

/** When a stage goes out. `slug` and `label` are Saba's. */
export const reminderRuleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  enabled: z.boolean(),
  /** `HH:MM`, 24 h, Caracas time. */
  sendTime: sendTimeSchema,
});
export type TReminderRule = z.infer<typeof reminderRuleSchema>;

export const reminderChannelSchema = z.object({ enabled: z.boolean() });
export type TReminderChannel = z.infer<typeof reminderChannelSchema>;

/** Where the test went. */
export const reminderTestSchema = z.object({ to: z.string() });
export type TReminderTest = z.infer<typeof reminderTestSchema>;

/** Path of one stage. The pattern keeps `..` and `/` out of the URL sent to Saba. */
export const reminderStageParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9_]+$/, 'Esa etapa no existe.'),
});

/** Body of `PATCH /collections/reminders/:channel`. */
export const updateReminderChannelSchema = z.strictObject({
  enabled: z.boolean(),
});
export type TUpdateReminderChannel = z.infer<
  typeof updateReminderChannelSchema
>;

/** Body of `PATCH /collections/reminders/:channel/stages/:slug`: only what changes. */
export const updateReminderRuleSchema = z
  .strictObject({ enabled: z.boolean(), sendTime: sendTimeSchema })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: 'No hay nada para cambiar.',
  });
export type TUpdateReminderRule = z.infer<typeof updateReminderRuleSchema>;

export const reminderChannelResponseSchema = buildSafeResponseSchema(
  reminderChannelSchema
);
export type TReminderChannelResponse = z.infer<
  typeof reminderChannelResponseSchema
>;

export const reminderRuleResponseSchema =
  buildSafeResponseSchema(reminderRuleSchema);
export type TReminderRuleResponse = z.infer<typeof reminderRuleResponseSchema>;

export const reminderTestResponseSchema =
  buildSafeResponseSchema(reminderTestSchema);
export type TReminderTestResponse = z.infer<typeof reminderTestResponseSchema>;

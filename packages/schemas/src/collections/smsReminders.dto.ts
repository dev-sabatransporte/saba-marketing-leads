import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';

/** One SMS segment: Saba does not save a template that goes over it. */
export const SMS_MAX_CHARS = 160;

/**
 * Variables Saba replaces when it sends, with the sample data it measures the
 * limit with. The names are Saba's: they are written as is in the template.
 */
export const SMS_REMINDER_VARIABLES = {
  '{nombre}': 'Maria Gonzalez',
  '{numero_cuota}': '3',
  '{fecha_vencimiento}': '25/11/2026',
  '{monto}': '$120.00',
} as const;

/** The SMS a customer would get, filled with the sample data and never clipped. */
export function fillSmsReminder(message: string): string {
  return Object.entries(SMS_REMINDER_VARIABLES).reduce(
    (text, [variable, sample]) => text.split(variable).join(sample),
    message.trim()
  );
}

const sendTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escribe una hora válida.');

/** When a stage goes out. `slug` and `label` are Saba's. */
export const smsReminderRuleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  enabled: z.boolean(),
  /** `HH:MM`, 24 h, Caracas time. */
  sendTime: sendTimeSchema,
});
export type TSmsReminderRule = z.infer<typeof smsReminderRuleSchema>;

export const smsReminderTemplateSchema = z.object({
  slug: z.string(),
  message: z.string(),
});
export type TSmsReminderTemplate = z.infer<typeof smsReminderTemplateSchema>;

export const smsReminderStageSchema = smsReminderRuleSchema.extend(
  smsReminderTemplateSchema.shape
);
export type TSmsReminderStage = z.infer<typeof smsReminderStageSchema>;

export const smsReminderChannelSchema = z.object({ enabled: z.boolean() });
export type TSmsReminderChannel = z.infer<typeof smsReminderChannelSchema>;

/** `GET /collections/reminders/sms`: the whole screen, stages in Saba's order. */
export const smsRemindersSchema = smsReminderChannelSchema.extend({
  stages: z.array(smsReminderStageSchema),
});
export type TSmsReminders = z.infer<typeof smsRemindersSchema>;

/** Where the test SMS went. */
export const smsReminderTestSchema = z.object({ to: z.string() });
export type TSmsReminderTest = z.infer<typeof smsReminderTestSchema>;

/** Path of one stage. The pattern keeps `..` and `/` out of the URL sent to Saba. */
export const smsReminderStageParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9_]+$/, 'Esa etapa no existe.'),
});

/** Body of `PATCH /collections/reminders/sms`. */
export const updateSmsReminderChannelSchema = z.strictObject({
  enabled: z.boolean(),
});
export type TUpdateSmsReminderChannel = z.infer<
  typeof updateSmsReminderChannelSchema
>;

/** Body of `PATCH /collections/reminders/sms/stages/:slug`: only what changes. */
export const updateSmsReminderRuleSchema = z
  .strictObject({ enabled: z.boolean(), sendTime: sendTimeSchema })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: 'No hay nada para cambiar.',
  });
export type TUpdateSmsReminderRule = z.infer<
  typeof updateSmsReminderRuleSchema
>;

/** Body of `PUT /collections/reminders/sms/stages/:slug/template`; also the panel's form. */
export const saveSmsReminderTemplateSchema = z.strictObject({
  message: z
    .string()
    .trim()
    .min(1, 'Escribe el mensaje.')
    .refine((message) => fillSmsReminder(message).length <= SMS_MAX_CHARS, {
      message: `El mensaje no puede pasar de ${SMS_MAX_CHARS} caracteres con los datos de ejemplo.`,
    }),
});
export type TSaveSmsReminderTemplate = z.infer<
  typeof saveSmsReminderTemplateSchema
>;

export const smsRemindersResponseSchema =
  buildSafeResponseSchema(smsRemindersSchema);
export type TSmsRemindersResponse = z.infer<typeof smsRemindersResponseSchema>;

export const smsReminderChannelResponseSchema = buildSafeResponseSchema(
  smsReminderChannelSchema
);
export type TSmsReminderChannelResponse = z.infer<
  typeof smsReminderChannelResponseSchema
>;

export const smsReminderRuleResponseSchema = buildSafeResponseSchema(
  smsReminderRuleSchema
);
export type TSmsReminderRuleResponse = z.infer<
  typeof smsReminderRuleResponseSchema
>;

export const smsReminderTemplateResponseSchema = buildSafeResponseSchema(
  smsReminderTemplateSchema
);
export type TSmsReminderTemplateResponse = z.infer<
  typeof smsReminderTemplateResponseSchema
>;

export const smsReminderTestResponseSchema = buildSafeResponseSchema(
  smsReminderTestSchema
);
export type TSmsReminderTestResponse = z.infer<
  typeof smsReminderTestResponseSchema
>;

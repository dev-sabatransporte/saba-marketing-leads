import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';
import { reminderChannelSchema, reminderRuleSchema } from './reminders.dto';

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

export const smsReminderTemplateSchema = z.object({
  slug: z.string(),
  message: z.string(),
});
export type TSmsReminderTemplate = z.infer<typeof smsReminderTemplateSchema>;

export const smsReminderStageSchema = reminderRuleSchema.extend(
  smsReminderTemplateSchema.shape
);
export type TSmsReminderStage = z.infer<typeof smsReminderStageSchema>;

/** `GET /collections/reminders/sms`: the whole screen, stages in Saba's order. */
export const smsRemindersSchema = reminderChannelSchema.extend({
  stages: z.array(smsReminderStageSchema),
});
export type TSmsReminders = z.infer<typeof smsRemindersSchema>;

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

export const smsReminderTemplateResponseSchema = buildSafeResponseSchema(
  smsReminderTemplateSchema
);
export type TSmsReminderTemplateResponse = z.infer<
  typeof smsReminderTemplateResponseSchema
>;

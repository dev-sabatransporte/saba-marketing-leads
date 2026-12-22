import { z } from 'zod';
import { buildSafeResponseSchema } from '../utils';
import {
  fillReminder,
  reminderChannelSchema,
  reminderRuleSchema,
} from './reminders.dto';
import { SMS_REMINDER_VARIABLES } from './smsReminders.dto';

/** What a lock screen shows: Saba does not save a template that goes over it. */
export const PUSH_TITLE_MAX_CHARS = 65;
export const PUSH_MESSAGE_MAX_CHARS = 178;

/** The same variables as the SMS, but Saba greets with the first name only. */
export const PUSH_REMINDER_VARIABLES = {
  ...SMS_REMINDER_VARIABLES,
  '{nombre}': 'Maria',
} as const;

/** A title or message as a customer would get it, with the sample data and never clipped. */
export function fillPushReminder(text: string): string {
  return fillReminder(text, PUSH_REMINDER_VARIABLES);
}

export const pushReminderTemplateSchema = z.object({
  slug: z.string(),
  title: z.string(),
  message: z.string(),
});
export type TPushReminderTemplate = z.infer<typeof pushReminderTemplateSchema>;

export const pushReminderStageSchema = reminderRuleSchema.extend(
  pushReminderTemplateSchema.shape
);
export type TPushReminderStage = z.infer<typeof pushReminderStageSchema>;

/** `GET /collections/reminders/push`: the whole screen, stages in Saba's order. */
export const pushRemindersSchema = reminderChannelSchema.extend({
  stages: z.array(pushReminderStageSchema),
});
export type TPushReminders = z.infer<typeof pushRemindersSchema>;

/** Body of `PUT /collections/reminders/push/stages/:slug/template`; also the panel's form. */
export const savePushReminderTemplateSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe el título.')
    .refine((title) => fillPushReminder(title).length <= PUSH_TITLE_MAX_CHARS, {
      message: `El título no puede pasar de ${PUSH_TITLE_MAX_CHARS} caracteres con los datos de ejemplo.`,
    }),
  message: z
    .string()
    .trim()
    .min(1, 'Escribe el mensaje.')
    .refine(
      (message) => fillPushReminder(message).length <= PUSH_MESSAGE_MAX_CHARS,
      {
        message: `El mensaje no puede pasar de ${PUSH_MESSAGE_MAX_CHARS} caracteres con los datos de ejemplo.`,
      }
    ),
});
export type TSavePushReminderTemplate = z.infer<
  typeof savePushReminderTemplateSchema
>;

export const pushRemindersResponseSchema =
  buildSafeResponseSchema(pushRemindersSchema);
export type TPushRemindersResponse = z.infer<
  typeof pushRemindersResponseSchema
>;

export const pushReminderTemplateResponseSchema = buildSafeResponseSchema(
  pushReminderTemplateSchema
);
export type TPushReminderTemplateResponse = z.infer<
  typeof pushReminderTemplateResponseSchema
>;

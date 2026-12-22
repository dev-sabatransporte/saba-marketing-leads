import { getAPIClient } from '@/lib/api';
import { EmailRemindersServiceClass } from './emailReminders.service';
import { RemindersServiceClass } from './reminders.service';
import { SmsRemindersServiceClass } from './smsReminders.service';

const remindersApi = getAPIClient().v1.collections;

export const RemindersService = new RemindersServiceClass(remindersApi);

export const SmsRemindersService = new SmsRemindersServiceClass(remindersApi);

export const EmailRemindersService = new EmailRemindersServiceClass(
  remindersApi
);

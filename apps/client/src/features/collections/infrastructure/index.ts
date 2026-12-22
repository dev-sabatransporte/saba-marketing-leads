import { getAPIClient } from '@/lib/api';
import { RemindersServiceClass } from './reminders.service';
import { SmsRemindersServiceClass } from './smsReminders.service';

const remindersApi = getAPIClient().v1.collections;

export const RemindersService = new RemindersServiceClass(remindersApi);

export const SmsRemindersService = new SmsRemindersServiceClass(remindersApi);

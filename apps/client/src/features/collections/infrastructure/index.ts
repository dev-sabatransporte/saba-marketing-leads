import { getAPIClient } from '@/lib/api';
import { BulkSmsServiceClass } from './bulkSms.service';
import { EmailRemindersServiceClass } from './emailReminders.service';
import { PushRemindersServiceClass } from './pushReminders.service';
import { RemindersServiceClass } from './reminders.service';
import { SmsRemindersServiceClass } from './smsReminders.service';

const collectionsApi = getAPIClient().v1.collections;

export const BulkSmsService = new BulkSmsServiceClass(collectionsApi);

export const RemindersService = new RemindersServiceClass(collectionsApi);

export const SmsRemindersService = new SmsRemindersServiceClass(collectionsApi);

export const EmailRemindersService = new EmailRemindersServiceClass(
  collectionsApi
);

export const PushRemindersService = new PushRemindersServiceClass(
  collectionsApi
);

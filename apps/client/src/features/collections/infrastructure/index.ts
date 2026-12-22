import { getAPIClient } from '@/lib/api';
import { SmsRemindersServiceClass } from './smsReminders.service';

export const SmsRemindersService = new SmsRemindersServiceClass(
  getAPIClient().v1.collections
);

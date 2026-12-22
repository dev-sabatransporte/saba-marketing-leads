import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { RemindersTodayPort } from '../../application/ports/RemindersTodayPort';
import type { RemindersToday } from '../../domain/ReminderSends';
import { countsSchema, HttpSabaReminderClient } from './HttpSabaReminderClient';

// Saba server contract: mapped here to this repo's domain.
const summaryResponse = z.object({
  today: z.object({
    sms: countsSchema,
    email: countsSchema,
    push: countsSchema,
  }),
});

@Injectable()
export class HttpSabaRemindersToday
  extends HttpSabaReminderClient
  implements RemindersTodayPort
{
  async readToday(credential: string): Promise<RemindersToday> {
    const { today } = await this.ask(
      credential,
      'GET',
      '/summary',
      summaryResponse
    );
    return today;
  }
}

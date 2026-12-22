import { Injectable } from '@nestjs/common';
import type { CustomerSendsPort } from '../../application/ports/CustomerSendsPort';
import type { ReminderSends } from '../../domain/ReminderSends';
import { HttpSabaReminderClient } from './HttpSabaReminderClient';

@Injectable()
export class HttpSabaCustomerSends
  extends HttpSabaReminderClient
  implements CustomerSendsPort
{
  async listSends(
    applicationId: string,
    page: number,
    credential: string
  ): Promise<ReminderSends> {
    return this.askSends(
      credential,
      `/applications/${applicationId}/logs`,
      page
    );
  }
}

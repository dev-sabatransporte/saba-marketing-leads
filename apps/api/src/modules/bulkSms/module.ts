import { Module } from '@nestjs/common';
import { loadSabaApiConfig } from '../../infrastructure/saba/sabaApi';
import { HttpSabaBulkSms } from './infrastructure/external/HttpSabaBulkSms';
import { BulkSmsController } from './infrastructure/web/BulkSmsController';
import { BULK_SMS_TOKENS } from './tokens';

/** Bulk SMS to customers, sent and recorded by Saba through its server. */
@Module({
  controllers: [BulkSmsController],
  providers: [
    { provide: BULK_SMS_TOKENS.Config, useFactory: () => loadSabaApiConfig() },
    { provide: BULK_SMS_TOKENS.BulkSms, useClass: HttpSabaBulkSms },
  ],
})
export class BulkSmsModule {}

import { Module } from '@nestjs/common';
import { loadSabaApiConfig } from '../../infrastructure/saba/sabaApi';
import { HttpSabaSmsReminders } from './infrastructure/external/HttpSabaSmsReminders';
import { SmsRemindersController } from './infrastructure/web/SmsRemindersController';
import { COLLECTION_REMINDERS_TOKENS } from './tokens';

/** Payment reminder settings, owned by Saba and edited through its server. */
@Module({
  controllers: [SmsRemindersController],
  providers: [
    {
      provide: COLLECTION_REMINDERS_TOKENS.Config,
      useFactory: () => loadSabaApiConfig(),
    },
    {
      provide: COLLECTION_REMINDERS_TOKENS.SmsReminders,
      useClass: HttpSabaSmsReminders,
    },
  ],
})
export class CollectionRemindersModule {}

import { Module } from '@nestjs/common';
import { loadSabaApiConfig } from '../../infrastructure/saba/sabaApi';
import { HttpSabaEmailReminders } from './infrastructure/external/HttpSabaEmailReminders';
import { HttpSabaSmsReminders } from './infrastructure/external/HttpSabaSmsReminders';
import { EmailRemindersController } from './infrastructure/web/EmailRemindersController';
import { SmsRemindersController } from './infrastructure/web/SmsRemindersController';
import { COLLECTION_REMINDERS_TOKENS } from './tokens';

/** Payment reminder settings, owned by Saba and edited through its server. */
@Module({
  controllers: [SmsRemindersController, EmailRemindersController],
  providers: [
    {
      provide: COLLECTION_REMINDERS_TOKENS.Config,
      useFactory: () => loadSabaApiConfig(),
    },
    {
      provide: COLLECTION_REMINDERS_TOKENS.SmsReminders,
      useClass: HttpSabaSmsReminders,
    },
    {
      provide: COLLECTION_REMINDERS_TOKENS.EmailReminders,
      useClass: HttpSabaEmailReminders,
    },
  ],
})
export class CollectionRemindersModule {}

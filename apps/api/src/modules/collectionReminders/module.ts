import { Module } from '@nestjs/common';
import { loadSabaApiConfig } from '../../infrastructure/saba/sabaApi';
import { HttpSabaCustomerSends } from './infrastructure/external/HttpSabaCustomerSends';
import { HttpSabaEmailReminders } from './infrastructure/external/HttpSabaEmailReminders';
import { HttpSabaPushReminders } from './infrastructure/external/HttpSabaPushReminders';
import { HttpSabaRemindersToday } from './infrastructure/external/HttpSabaRemindersToday';
import { HttpSabaSmsReminders } from './infrastructure/external/HttpSabaSmsReminders';
import { CustomerSendsController } from './infrastructure/web/CustomerSendsController';
import { EmailRemindersController } from './infrastructure/web/EmailRemindersController';
import { PushRemindersController } from './infrastructure/web/PushRemindersController';
import { RemindersTodayController } from './infrastructure/web/RemindersTodayController';
import { SmsRemindersController } from './infrastructure/web/SmsRemindersController';
import { COLLECTION_REMINDERS_TOKENS } from './tokens';

/** Payment reminder settings, owned by Saba and edited through its server. */
@Module({
  controllers: [
    SmsRemindersController,
    EmailRemindersController,
    PushRemindersController,
    CustomerSendsController,
    RemindersTodayController,
  ],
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
    {
      provide: COLLECTION_REMINDERS_TOKENS.PushReminders,
      useClass: HttpSabaPushReminders,
    },
    {
      provide: COLLECTION_REMINDERS_TOKENS.CustomerSends,
      useClass: HttpSabaCustomerSends,
    },
    {
      provide: COLLECTION_REMINDERS_TOKENS.RemindersToday,
      useClass: HttpSabaRemindersToday,
    },
  ],
})
export class CollectionRemindersModule {}

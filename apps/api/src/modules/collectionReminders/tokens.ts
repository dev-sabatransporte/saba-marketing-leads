export const COLLECTION_REMINDERS_TOKENS = {
  Config: Symbol('SabaConfig'),
  SmsReminders: Symbol('SmsRemindersPort'),
  EmailReminders: Symbol('EmailRemindersPort'),
  CustomerSends: Symbol('CustomerSendsPort'),
  PushReminders: Symbol('PushRemindersPort'),
  RemindersToday: Symbol('RemindersTodayPort'),
} as const;

export const COLLECTION_REMINDERS_TOKENS = {
  Config: Symbol('SabaConfig'),
  SmsReminders: Symbol('SmsRemindersPort'),
  EmailReminders: Symbol('EmailRemindersPort'),
  PushReminders: Symbol('PushRemindersPort'),
} as const;

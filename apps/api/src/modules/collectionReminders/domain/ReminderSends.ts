/** Reminders of one channel, in a period. Saba does not log the tests. */
export interface ReminderTotals {
  sent: number;
  failed: number;
}

export type ReminderChannelName = 'sms' | 'email' | 'push';
export type ReminderSendStatus = 'sent' | 'failed';

/** Today in Caracas. */
export type RemindersToday = Record<ReminderChannelName, ReminderTotals>;

/** Days in Caracas, `YYYY-MM-DD`, both included. */
export interface ReminderSendsFilters {
  from?: string;
  to?: string;
  status?: ReminderSendStatus;
}

/** One reminder that already went out, or tried to. */
export interface ReminderSend {
  id: string;
  channel: ReminderChannelName;
  /** Of the customer, in Saba. */
  applicationId: string | null;
  clientName: string | null;
  installmentNumber: number | null;
  /** `null` if the stage no longer exists. */
  stageLabel: string | null;
  /** Only in email: Saba keeps the phones to itself. */
  recipient: string | null;
  /** The text of the SMS or the push, or the subject of the email. */
  message: string | null;
  /** An old send without its text: Saba rebuilt it from today's template. */
  messageRebuilt: boolean;
  status: ReminderSendStatus;
  error: string | null;
  sentAt: string;
}

export interface ReminderSends {
  total: number;
  /** Newest first. */
  items: ReminderSend[];
}

/** One customer who gets today's reminder of a stage. */
export interface UpcomingReminder {
  /** The installment's id. */
  id: string;
  clientName: string | null;
  /** Never in push. */
  recipient: string | null;
  /** How many devices get it. Only in push. */
  devices: number | null;
  installmentNumber: number | null;
  /** `YYYY-MM-DD`. */
  dueDate: string | null;
  /** The text of the SMS or the push, or the subject of the email. */
  message: string | null;
  /** Only in email. */
  intro: string | null;
}

export interface UpcomingReminders {
  /** Today in Caracas, `YYYY-MM-DD`. */
  date: string;
  total: number;
  alreadySent: number;
  missingContact: number;
  items: UpcomingReminder[];
}

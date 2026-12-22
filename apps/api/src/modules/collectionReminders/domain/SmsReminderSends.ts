/** Reminders since the first one. Saba does not log the tests. */
export interface SmsReminderTotals {
  sent: number;
  failed: number;
}

/** One reminder that already went out, or tried to. */
export interface SmsReminderSend {
  id: string;
  clientName: string | null;
  installmentNumber: number | null;
  message: string | null;
  /** An old send without its text: Saba rebuilt it from today's template. */
  messageRebuilt: boolean;
  status: 'sent' | 'failed';
  error: string | null;
  sentAt: string;
}

export interface SmsReminderSends {
  total: number;
  /** Newest first. */
  items: SmsReminderSend[];
}

/** One customer who gets today's reminder of a stage. */
export interface UpcomingSmsReminder {
  /** The installment's id. */
  id: string;
  clientName: string | null;
  recipient: string | null;
  installmentNumber: number | null;
  /** `YYYY-MM-DD`. */
  dueDate: string | null;
  message: string | null;
}

export interface UpcomingSmsReminders {
  /** Today in Caracas, `YYYY-MM-DD`. */
  date: string;
  total: number;
  alreadySent: number;
  missingContact: number;
  items: UpcomingSmsReminder[];
}

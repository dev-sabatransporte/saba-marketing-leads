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
  items: SmsReminderSend[];
}

/** One customer who gets today's reminder of a stage. */
export interface UpcomingSmsReminder {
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

const sentAtFormat = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  dateStyle: 'short',
  timeStyle: 'short',
});

export function formatSentAt(iso: string): string {
  return sentAtFormat.format(new Date(iso));
}

/** `2026-12-22` → `22/12/2026`. Not through `Date`: it would move the day. */
export function formatDay(ymd: string): string {
  return ymd.slice(0, 10).split('-').reverse().join('/');
}

/** Today's list in one line: when it goes out and who was left out. */
export function describeUpcoming(
  { date, alreadySent, missingContact }: UpcomingSmsReminders,
  sendTime: string
): string {
  return [
    `Hoy ${formatDay(date)}, a las ${sendTime} (Caracas)`,
    alreadySent > 0 && `${alreadySent} ya enviados hoy`,
    missingContact > 0 && `${missingContact} sin teléfono`,
  ]
    .filter(Boolean)
    .join(' · ');
}

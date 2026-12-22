import type { ReminderChannel } from './reminders.model';

export interface ReminderTotals {
  sent: number;
  failed: number;
}

/** One reminder that already went out, or tried to. */
export interface ReminderSend {
  id: string;
  channel: ReminderChannel;
  /** Of the customer: opens all their sends. */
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
  status: 'sent' | 'failed';
  error: string | null;
  sentAt: string;
}

/** Days in Caracas, `YYYY-MM-DD`, both included. */
export interface ReminderSendsFilters {
  from?: string;
  to?: string;
  status?: ReminderSend['status'];
}

export function hasFilters({
  from,
  to,
  status,
}: ReminderSendsFilters): boolean {
  return Boolean(from || to || status);
}

export interface ReminderSends {
  total: number;
  items: ReminderSend[];
}

/** One customer who gets today's reminder of a stage. */
export interface UpcomingReminder {
  id: string;
  clientName: string | null;
  /** Never in push. */
  recipient: string | null;
  /** How many devices get it. Only in push. */
  devices: number | null;
  installmentNumber: number | null;
  /** `YYYY-MM-DD`. */
  dueDate: string | null;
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

/** Where an upcoming reminder goes: a phone, an email or, in push, how many devices. */
export function describeRecipient({
  recipient,
  devices,
}: Pick<UpcomingReminder, 'recipient' | 'devices'>): string {
  if (devices === null) return recipient ?? '—';
  return devices === 1 ? '1 dispositivo' : `${devices} dispositivos`;
}

/** Today's list in one line: when it goes out and who was left out. */
export function describeUpcoming(
  { date, alreadySent, missingContact }: UpcomingReminders,
  sendTime: string,
  /** What they lack, e.g. "teléfono". */
  contactName: string
): string {
  return [
    `Hoy ${formatDay(date)}, a las ${sendTime} (Caracas)`,
    alreadySent > 0 && `${alreadySent} ya enviados hoy`,
    missingContact > 0 && `${missingContact} sin ${contactName}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

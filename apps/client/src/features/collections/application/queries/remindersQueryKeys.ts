import type { ReminderChannel } from '../../domain/reminders.model';

export function remindersQueryKey(channel: ReminderChannel): readonly string[] {
  return ['collections', 'reminders', channel];
}

/** Of every stage and page of the channel. */
export function upcomingQueryKey(channel: ReminderChannel): readonly string[] {
  return ['collections', 'upcoming', channel];
}

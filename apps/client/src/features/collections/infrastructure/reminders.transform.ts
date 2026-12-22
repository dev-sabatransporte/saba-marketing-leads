import type {
  TReminderRule,
  TReminderSends,
  TReminderTotals,
  TUpcomingReminders,
} from '@repo/schemas';
import type {
  ReminderSends,
  ReminderTotals,
  UpcomingReminders,
} from '../domain/reminderSends.model';
import type { ReminderRule } from '../domain/reminders.model';

export function toRuleDomain(dto: TReminderRule): ReminderRule {
  return {
    slug: dto.slug,
    label: dto.label,
    enabled: dto.enabled,
    sendTime: dto.sendTime,
  };
}

export function toSendsDomain(dto: TReminderSends): ReminderSends {
  return {
    total: dto.total,
    items: dto.items.map((send) => ({
      id: send.id,
      channel: send.channel,
      applicationId: send.applicationId,
      clientName: send.clientName,
      installmentNumber: send.installmentNumber,
      stageLabel: send.stageLabel,
      recipient: send.recipient,
      message: send.message,
      messageRebuilt: send.messageRebuilt,
      status: send.status,
      error: send.error,
      sentAt: send.sentAt,
    })),
  };
}

export function toUpcomingDomain(dto: TUpcomingReminders): UpcomingReminders {
  return {
    date: dto.date,
    total: dto.total,
    alreadySent: dto.alreadySent,
    missingContact: dto.missingContact,
    items: dto.items.map((reminder) => ({
      id: reminder.id,
      clientName: reminder.clientName,
      recipient: reminder.recipient,
      devices: reminder.devices,
      installmentNumber: reminder.installmentNumber,
      dueDate: reminder.dueDate,
      message: reminder.message,
      intro: reminder.intro,
    })),
  };
}

export function toTotalsDomain(dto: TReminderTotals): ReminderTotals {
  return { sent: dto.sent, failed: dto.failed };
}

import type {
  TSmsReminderRule,
  TSmsReminderSends,
  TSmsReminders,
  TSmsReminderTemplate,
  TSmsReminderTotals,
  TUpcomingSmsReminders,
} from '@repo/schemas';
import type {
  SmsReminderSends,
  SmsReminderTotals,
  UpcomingSmsReminders,
} from '../domain/smsReminderSends.model';
import type {
  SmsReminderRule,
  SmsReminders,
  SmsReminderTemplate,
} from '../domain/smsReminders.model';

export function toRuleDomain(dto: TSmsReminderRule): SmsReminderRule {
  return {
    slug: dto.slug,
    label: dto.label,
    enabled: dto.enabled,
    sendTime: dto.sendTime,
  };
}

export function toTemplateDomain(
  dto: TSmsReminderTemplate
): SmsReminderTemplate {
  return { slug: dto.slug, message: dto.message };
}

export function toSmsRemindersDomain(dto: TSmsReminders): SmsReminders {
  return {
    enabled: dto.enabled,
    stages: dto.stages.map((stage) => ({
      ...toRuleDomain(stage),
      ...toTemplateDomain(stage),
    })),
  };
}

export function toTotalsDomain(dto: TSmsReminderTotals): SmsReminderTotals {
  return { sent: dto.sent, failed: dto.failed };
}

export function toSendsDomain(dto: TSmsReminderSends): SmsReminderSends {
  return {
    total: dto.total,
    items: dto.items.map((send) => ({
      id: send.id,
      clientName: send.clientName,
      installmentNumber: send.installmentNumber,
      message: send.message,
      messageRebuilt: send.messageRebuilt,
      status: send.status,
      error: send.error,
      sentAt: send.sentAt,
    })),
  };
}

export function toUpcomingDomain(
  dto: TUpcomingSmsReminders
): UpcomingSmsReminders {
  return {
    date: dto.date,
    total: dto.total,
    alreadySent: dto.alreadySent,
    missingContact: dto.missingContact,
    items: dto.items.map((reminder) => ({
      id: reminder.id,
      clientName: reminder.clientName,
      recipient: reminder.recipient,
      installmentNumber: reminder.installmentNumber,
      dueDate: reminder.dueDate,
      message: reminder.message,
    })),
  };
}

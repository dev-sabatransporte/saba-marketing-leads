import type { ReminderChannel } from '../domain/reminders.model';

interface ChannelTexts {
  /** As it reads in a sentence. */
  name: string;
  plural: string;
  /** What a customer needs to get it. */
  contactName: string;
  sentTitle: string;
  sentColumn: string;
  upcomingColumn: string;
}

export const CHANNEL_TEXTS: Record<ReminderChannel, ChannelTexts> = {
  sms: {
    name: 'SMS',
    plural: 'SMS',
    contactName: 'teléfono',
    sentTitle: 'SMS enviados',
    sentColumn: 'Mensaje enviado',
    upcomingColumn: 'Mensaje a enviar',
  },
  email: {
    name: 'email',
    plural: 'emails',
    contactName: 'correo',
    sentTitle: 'Emails enviados',
    sentColumn: 'Email enviado',
    upcomingColumn: 'Email a enviar',
  },
};

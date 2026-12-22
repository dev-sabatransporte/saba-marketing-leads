import type { ReminderChannel } from '../domain/reminders.model';

interface ChannelTexts {
  /** On its own, e.g. in a table. */
  label: string;
  /** As it reads in a sentence. */
  name: string;
  plural: string;
  /** What a customer needs to get it. */
  contactName: string;
  sentTitle: string;
  sentColumn: string;
  upcomingColumn: string;
  /** What still goes out while the channel is off. */
  offNote?: string;
}

export const CHANNEL_TEXTS: Record<ReminderChannel, ChannelTexts> = {
  sms: {
    label: 'SMS',
    name: 'SMS',
    plural: 'SMS',
    contactName: 'teléfono',
    sentTitle: 'SMS enviados',
    sentColumn: 'Mensaje enviado',
    upcomingColumn: 'Mensaje a enviar',
  },
  email: {
    label: 'Email',
    name: 'email',
    plural: 'emails',
    contactName: 'correo',
    sentTitle: 'Emails enviados',
    sentColumn: 'Email enviado',
    upcomingColumn: 'Email a enviar',
  },
  push: {
    label: 'Push',
    name: 'push',
    plural: 'avisos push',
    contactName: 'dispositivo',
    sentTitle: 'Push enviados',
    sentColumn: 'Push enviado',
    upcomingColumn: 'Push a enviar',
    offNote:
      'Mientras tanto siguen saliendo los avisos push antiguos (día del pago, 3 y 7 días antes).',
  },
};

import type {
  TSmsReminderSends,
  TSmsReminders,
  TUpcomingSmsReminders,
} from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';

export const smsRemindersUrl = `${BACKEND_URL}/v1/collections/reminders/sms`;

export function smsRemindersFixture(): TSmsReminders {
  return {
    enabled: true,
    stages: [
      {
        slug: 'due_minus_7',
        label: '7 días antes',
        enabled: true,
        sendTime: '09:00',
        message: 'Hola {nombre}, tu pago #{numero_cuota} vence en 7 días.',
      },
      {
        slug: 'due_day',
        label: 'Día del pago',
        enabled: false,
        sendTime: '14:30',
        message: 'Hoy vence tu pago de {monto}.',
      },
    ],
  };
}

export function smsSendsFixture(): TSmsReminderSends {
  return {
    total: 2,
    items: [
      {
        id: 'log-2',
        clientName: 'Ana Pérez',
        installmentNumber: 3,
        message: 'Hoy vence tu pago de $120.00.',
        messageRebuilt: false,
        status: 'failed',
        error: 'número inválido',
        sentAt: '2026-12-22T01:30:00+00:00',
      },
      {
        id: 'log-1',
        clientName: null,
        installmentNumber: 2,
        message: 'Tu pago vence en 7 días.',
        messageRebuilt: true,
        status: 'sent',
        error: null,
        sentAt: '2026-12-20T13:00:00+00:00',
      },
    ],
  };
}

export function upcomingSmsFixture(): TUpcomingSmsReminders {
  return {
    date: '2026-12-22',
    total: 1,
    alreadySent: 2,
    missingContact: 0,
    items: [
      {
        id: 'ins-1',
        clientName: 'Luis Rojas',
        recipient: '04120000000',
        installmentNumber: 5,
        dueDate: '2026-12-29',
        message: 'Hola Luis, tu pago #5 vence en 7 días.',
      },
    ],
  };
}

export const collectionRemindersHandlers = [
  http.get(`${smsRemindersUrl}/totals`, () =>
    HttpResponse.json({ success: true, data: { sent: 1234, failed: 7 } })
  ),
  http.get(`${smsRemindersUrl}/sends`, () =>
    HttpResponse.json({ success: true, data: smsSendsFixture() })
  ),
  http.get(`${smsRemindersUrl}/stages/:slug/upcoming`, () =>
    HttpResponse.json({ success: true, data: upcomingSmsFixture() })
  ),
  http.get(smsRemindersUrl, () =>
    HttpResponse.json({ success: true, data: smsRemindersFixture() })
  ),
];

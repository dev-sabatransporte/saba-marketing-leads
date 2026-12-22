import type { TSmsReminders } from '@repo/schemas';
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

export const collectionRemindersHandlers = [
  http.get(smsRemindersUrl, () =>
    HttpResponse.json({ success: true, data: smsRemindersFixture() })
  ),
];

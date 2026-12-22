import type {
  TEmailReminders,
  TPreviewEmailReminder,
  TPushReminders,
  TReminderSends,
  TRemindersToday,
  TSmsReminders,
  TUpcomingReminders,
} from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';

export const emailRemindersUrl = `${BACKEND_URL}/v1/collections/reminders/email`;
export const pushRemindersUrl = `${BACKEND_URL}/v1/collections/reminders/push`;
export const smsRemindersUrl = `${BACKEND_URL}/v1/collections/reminders/sms`;

export const remindersTodayUrl = `${BACKEND_URL}/v1/collections/reminders/today`;

export const CUSTOMER_APPLICATION_ID = '3f2b8c1a-5d4e-4f6a-9b7c-0d1e2f3a4b5c';
export const customerSendsUrl = `${BACKEND_URL}/v1/collections/reminders/applications/:applicationId/sends`;

export function remindersTodayFixture(): TRemindersToday {
  return {
    sms: { sent: 120, failed: 4 },
    email: { sent: 85, failed: 0 },
    push: { sent: 60, failed: 2 },
  };
}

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

export function emailRemindersFixture(): TEmailReminders {
  return {
    enabled: true,
    stages: [
      {
        slug: 'due_minus_7',
        label: '7 días antes',
        enabled: true,
        sendTime: '09:00',
        subject: 'Tu cuota vence en 7 días',
        intro: 'Te recordamos tu cuota.',
      },
      {
        slug: 'due_day',
        label: 'Día del pago',
        enabled: false,
        sendTime: '14:30',
        subject: 'Tu cuota vence hoy',
        intro: '',
      },
    ],
  };
}

export function pushRemindersFixture(): TPushReminders {
  return {
    enabled: true,
    stages: [
      {
        slug: 'due_minus_7',
        label: '7 días antes',
        enabled: true,
        sendTime: '09:00',
        title: 'Tu cuota #{numero_cuota}',
        message: 'Hola {nombre}, vence el {fecha_vencimiento}.',
      },
      {
        slug: 'due_day',
        label: 'Día del pago',
        enabled: false,
        sendTime: '14:30',
        title: 'Hoy vence tu cuota',
        message: 'Paga {monto} en la app.',
      },
    ],
  };
}

export function upcomingPushesFixture(): TUpcomingReminders {
  return {
    date: '2026-12-22',
    total: 1,
    alreadySent: 0,
    missingContact: 3,
    items: [
      {
        id: 'ins-1',
        clientName: 'Luis Rojas',
        recipient: null,
        devices: 2,
        installmentNumber: 5,
        dueDate: '2026-12-29',
        message: 'Tu cuota #5 — Hola Luis',
        intro: null,
      },
    ],
  };
}

export function smsSendsFixture(): TReminderSends {
  return {
    total: 2,
    items: [
      {
        id: 'log-2',
        channel: 'sms',
        applicationId: CUSTOMER_APPLICATION_ID,
        stageLabel: 'Día del pago',
        clientName: 'Ana Pérez',
        installmentNumber: 3,
        recipient: null,
        message: 'Hoy vence tu pago de $120.00.',
        messageRebuilt: false,
        status: 'failed',
        error: 'número inválido',
        sentAt: '2026-12-22T01:30:00+00:00',
      },
      {
        id: 'log-1',
        channel: 'sms',
        applicationId: null,
        stageLabel: '7 días antes',
        clientName: null,
        installmentNumber: 2,
        recipient: null,
        message: 'Tu pago vence en 7 días.',
        messageRebuilt: true,
        status: 'sent',
        error: null,
        sentAt: '2026-12-20T13:00:00+00:00',
      },
    ],
  };
}

export function upcomingSmsFixture(): TUpcomingReminders {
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
        devices: null,
        installmentNumber: 5,
        dueDate: '2026-12-29',
        message: 'Hola Luis, tu pago #5 vence en 7 días.',
        intro: null,
      },
    ],
  };
}

export function emailSendsFixture(): TReminderSends {
  return {
    total: 1,
    items: [
      {
        id: 'log-3',
        channel: 'email',
        applicationId: CUSTOMER_APPLICATION_ID,
        stageLabel: 'Día del pago',
        clientName: 'Ana Pérez',
        installmentNumber: 3,
        recipient: 'ana@example.com',
        message: 'Tu cuota vence hoy',
        messageRebuilt: true,
        status: 'sent',
        error: null,
        sentAt: '2026-12-21T18:03:00+00:00',
      },
    ],
  };
}

/** One customer, in the three channels. */
export function customerSendsFixture(): TReminderSends {
  const [sms] = smsSendsFixture().items;
  const [email] = emailSendsFixture().items;
  if (!sms || !email) throw new Error('empty fixture');
  return {
    total: 3,
    items: [
      sms,
      email,
      {
        ...sms,
        id: 'log-4',
        channel: 'push',
        stageLabel: null,
        message: 'Tu cuota — Hola Ana',
        status: 'sent',
        error: null,
      },
    ],
  };
}

export function upcomingEmailsFixture(): TUpcomingReminders {
  return {
    date: '2026-12-22',
    total: 1,
    alreadySent: 0,
    missingContact: 2,
    items: [
      {
        id: 'ins-1',
        clientName: 'Luis Rojas',
        recipient: 'luis@example.com',
        devices: null,
        installmentNumber: 5,
        dueDate: '2026-12-29',
        message: 'Vence en una semana',
        intro: 'Evita recargos.',
      },
    ],
  };
}

export const collectionRemindersHandlers = [
  http.get(remindersTodayUrl, () =>
    HttpResponse.json({ success: true, data: remindersTodayFixture() })
  ),
  http.get(customerSendsUrl, () =>
    HttpResponse.json({ success: true, data: customerSendsFixture() })
  ),
  http.get(`${pushRemindersUrl}/totals`, () =>
    HttpResponse.json({ success: true, data: { sent: 4321, failed: 8 } })
  ),
  http.get(`${pushRemindersUrl}/sends`, () =>
    HttpResponse.json({ success: true, data: { total: 0, items: [] } })
  ),
  http.get(`${pushRemindersUrl}/stages/:slug/upcoming`, () =>
    HttpResponse.json({ success: true, data: upcomingPushesFixture() })
  ),
  http.get(pushRemindersUrl, () =>
    HttpResponse.json({ success: true, data: pushRemindersFixture() })
  ),
  http.get(`${emailRemindersUrl}/sends`, () =>
    HttpResponse.json({ success: true, data: emailSendsFixture() })
  ),
  http.get(`${emailRemindersUrl}/stages/:slug/upcoming`, () =>
    HttpResponse.json({ success: true, data: upcomingEmailsFixture() })
  ),
  http.get(emailRemindersUrl, () =>
    HttpResponse.json({ success: true, data: emailRemindersFixture() })
  ),
  http.post(
    `${emailRemindersUrl}/stages/:slug/preview`,
    async ({ request }) => {
      const draft = (await request.json()) as TPreviewEmailReminder;
      return HttpResponse.json({
        success: true,
        data: { subject: draft.subject, html: `<p>${draft.intro}</p>` },
      });
    }
  ),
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

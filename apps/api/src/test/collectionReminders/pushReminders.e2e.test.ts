import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { TPermission } from '@repo/schemas';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ErrorsModule } from '../../infrastructure/errors/ErrorsModule';
import { LoggingModule } from '../../infrastructure/logging/LoggingModule';
import { AuthModule } from '../../modules/auth/module';
import { AUTH_TOKENS } from '../../modules/auth/tokens';
import { CollectionRemindersModule } from '../../modules/collectionReminders/module';
import { ZodValidationPipe } from '../../shared/pipes/zodValidationPipe';
import { agent, FakeSabaAuthGateway } from '../support/fakeSabaAuth';

const BASE = '/collections/reminders/push';
const SABA = 'http://saba.test/api/marketing/collections/reminders/push';

type HttpMethod = 'get' | 'post' | 'put' | 'patch';

const RULE = {
  slug: 'due_minus_7',
  channel: 'push',
  label: '7 días antes',
  sort_order: 10,
  enabled: true,
  send_hour: 9,
  send_minute: 5,
  updated_at: '2026-12-20T12:00:00Z',
  updated_by: 'u-1',
};

const TEXTS = { title: 'Tu cuota', message: 'Hola' };

const ROUTES: [HttpMethod, string, object][] = [
  ['get', BASE, {}],
  ['get', `${BASE}/totals`, {}],
  ['get', `${BASE}/sends`, {}],
  ['get', `${BASE}/stages/due_day/upcoming`, {}],
  ['patch', BASE, { enabled: true }],
  ['patch', `${BASE}/stages/due_day`, { enabled: true }],
  ['put', `${BASE}/stages/due_day/template`, TEXTS],
  ['post', `${BASE}/stages/due_day/test`, {}],
];

interface SabaCall {
  method: string;
  url: string;
  body: unknown;
  headers: unknown;
}

// What every channel shares (errors of Saba, timeouts) is in smsReminders.e2e.test.ts.
describe('push payment reminders', () => {
  let app: INestApplication;

  function send(
    method: HttpMethod,
    path: string,
    body?: object,
    token = 'manager'
  ): request.Test {
    return request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  /** Saba answering by `<METHOD> <path after /push>`; records what it was asked. */
  function stubSaba(
    answers: Record<string, { status?: number; body: unknown }>
  ): SabaCall[] {
    const calls: SabaCall[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL, init: RequestInit = {}) => {
        const method = init.method ?? 'GET';
        const url = String(input);
        calls.push({
          method,
          url,
          body: init.body ? JSON.parse(String(init.body)) : undefined,
          headers: init.headers,
        });
        const answer = answers[`${method} ${url.replace(SABA, '')}`];
        if (!answer) throw new Error(`unexpected call: ${method} ${url}`);
        return new Response(JSON.stringify(answer.body), {
          status: answer.status ?? 200,
        });
      })
    );
    return calls;
  }

  beforeAll(async () => {
    const saba = new FakeSabaAuthGateway();
    const session = (token: string, permissions: TPermission[]) =>
      saba.sessions.set(token, agent({ permissions }));
    session('manager', ['collections:access', 'collections:push_reminders']);
    session('only-sms', ['collections:access', 'collections:sms_reminders']);
    session('no-collections', ['collections:push_reminders']);

    const moduleRef = await Test.createTestingModule({
      imports: [
        LoggingModule,
        ErrorsModule,
        AuthModule,
        CollectionRemindersModule,
      ],
    })
      .overrideProvider(AUTH_TOKENS.SabaAuthGateway)
      .useValue(saba)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    await app.init();
  });

  afterAll(() => app.close());
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe.each(['only-sms', 'no-collections'])(
    'with the session "%s"',
    (token) => {
      it.each(ROUTES)('%s %s answers 403', async (method, path, body) => {
        const calls = stubSaba({});
        const response = await send(method, path, body, token).expect(403);
        expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
        expect(calls).toEqual([]);
      });
    }
  );

  it('does not open the SMS reminders', async () => {
    const calls = stubSaba({});
    await send('get', '/collections/reminders/sms').expect(403);
    expect(calls).toEqual([]);
  });

  it('reads the switch, the stages and their templates as they are in Saba', async () => {
    const calls = stubSaba({
      'GET ': {
        body: { ok: true, channel: { channel: 'push', enabled: true } },
      },
      'GET /rules': {
        body: {
          ok: true,
          rules: [
            RULE,
            {
              ...RULE,
              slug: 'due_day',
              label: 'Día del pago',
              enabled: false,
              send_hour: 14,
              send_minute: 30,
            },
          ],
        },
      },
      'GET /templates': {
        body: {
          ok: true,
          templates: [
            { slug: 'due_day', title: 'Vence hoy', body: 'Paga {monto}' },
            {
              slug: 'due_minus_7',
              title: 'Vence en 7 días',
              body: 'Hola {nombre}',
            },
          ],
        },
      },
    });

    const response = await send('get', BASE).expect(200);

    expect(response.body).toEqual({
      success: true,
      data: {
        enabled: true,
        stages: [
          {
            slug: 'due_minus_7',
            label: '7 días antes',
            enabled: true,
            sendTime: '09:05',
            title: 'Vence en 7 días',
            message: 'Hola {nombre}',
          },
          {
            slug: 'due_day',
            label: 'Día del pago',
            enabled: false,
            sendTime: '14:30',
            title: 'Vence hoy',
            message: 'Paga {monto}',
          },
        ],
      },
    });
    expect(calls[0]?.headers).toMatchObject({
      Authorization: 'Bearer manager',
      'X-Saba-Service-Key': 'test-service-key',
    });
  });

  it('switches the channel in Saba', async () => {
    const calls = stubSaba({
      'PATCH ': {
        body: { ok: true, channel: { channel: 'push', enabled: false } },
      },
    });

    const response = await send('patch', BASE, { enabled: false }).expect(200);

    expect(response.body.data).toEqual({ enabled: false });
    expect(calls.map((call) => call.body)).toEqual([{ enabled: false }]);
  });

  it.each([
    [{ enabled: false }, { enabled: false }],
    [{ sendTime: '16:45' }, { send_hour: 16, send_minute: 45 }],
  ])('changes a stage in Saba: %o', async (patch, sent) => {
    const calls = stubSaba({
      'PATCH /rules/due_minus_7': {
        body: { ok: true, rule: { ...RULE, ...sent } },
      },
    });

    const response = await send(
      'patch',
      `${BASE}/stages/due_minus_7`,
      patch
    ).expect(200);

    expect(calls.map((call) => call.body)).toEqual([sent]);
    expect(response.body.data).toMatchObject({ slug: 'due_minus_7', ...patch });
  });

  it('saves a template in Saba', async () => {
    const calls = stubSaba({
      'PUT /templates/due_day': {
        body: {
          ok: true,
          template: { slug: 'due_day', title: 'Vence hoy', body: 'Paga ya' },
        },
      },
    });

    const response = await send('put', `${BASE}/stages/due_day/template`, {
      title: ' Vence hoy ',
      message: 'Paga ya ',
    }).expect(200);

    expect(calls.map((call) => call.body)).toEqual([
      { title: 'Vence hoy', body: 'Paga ya' },
    ]);
    expect(response.body.data).toEqual({
      slug: 'due_day',
      title: 'Vence hoy',
      message: 'Paga ya',
    });
  });

  it('accepts texts exactly at the limits once filled', async () => {
    const calls = stubSaba({
      'PUT /templates/due_day': {
        body: {
          ok: true,
          template: { slug: 'due_day', title: 'T', body: 'M' },
        },
      },
    });

    // {nombre} counts as the 5 letters of "Maria".
    await send('put', `${BASE}/stages/due_day/template`, {
      title: `{nombre}${'x'.repeat(60)}`,
      message: `{nombre}${'x'.repeat(173)}`,
    }).expect(200);

    expect(calls).toHaveLength(1);
  });

  it.each<[string, HttpMethod, string, object]>([
    ['an empty change', 'patch', BASE, {}],
    [
      'an invalid time',
      'patch',
      `${BASE}/stages/due_day`,
      { sendTime: '24:00' },
    ],
    [
      'a blank title',
      'put',
      `${BASE}/stages/due_day/template`,
      { title: ' ', message: 'Hola' },
    ],
    [
      'a missing message',
      'put',
      `${BASE}/stages/due_day/template`,
      { title: 'Hola' },
    ],
    [
      'a title over 65 once filled',
      'put',
      `${BASE}/stages/due_day/template`,
      { title: `{nombre}${'x'.repeat(61)}`, message: 'Hola' },
    ],
    [
      'a message over 178 once filled',
      'put',
      `${BASE}/stages/due_day/template`,
      { title: 'Hola', message: `{nombre}${'x'.repeat(174)}` },
    ],
    [
      'a stage that leaves the path',
      'post',
      `${BASE}/stages/..%2F..%2Fsms/test`,
      {},
    ],
  ])('rejects %s without asking Saba', async (_, method, path, body) => {
    const calls = stubSaba({});
    await send(method, path, body).expect(400);
    expect(calls).toEqual([]);
  });

  it('reads the totals of push only', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          ok: true,
          total: {
            sms: { sent: 9, failed: 9 },
            push: { sent: 120, failed: 3 },
          },
        })
      )
    );

    const response = await send('get', `${BASE}/totals`).expect(200);

    expect(response.body.data).toEqual({ sent: 120, failed: 3 });
  });

  it('answers "no disponible" if Saba has no push totals', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ ok: true, total: {} }))
    );

    const response = await send('get', `${BASE}/totals`).expect(424);

    expect(response.body.code).toBe('COLLECTION_REMINDERS_UNAVAILABLE');
  });

  it('lists the pushes sent, without a recipient', async () => {
    stubSaba({
      'GET /logs?page=2&page_size=20': {
        body: {
          ok: true,
          total: 21,
          logs: [
            {
              id: 'log-1',
              channel: 'push',
              application_id: 'app-1',
              stage_label: 'Día del pago',
              client_name: 'Ana Pérez',
              installment_number: 3,
              message_body: 'Vence hoy — Paga ya',
              message_body_reconstructed: false,
              recipient: null,
              status: 'sent',
              error: null,
              created_at: '2026-12-21T13:30:00+00:00',
            },
          ],
        },
      },
    });

    const response = await send('get', `${BASE}/sends?page=2`).expect(200);

    expect(response.body.data).toMatchObject({
      total: 21,
      items: [{ recipient: null, message: 'Vence hoy — Paga ya' }],
    });
  });

  it('filters the sends by day and status in Saba', async () => {
    const calls = stubSaba({
      'GET /logs?page=1&page_size=20&from=2026-12-01&to=2026-12-22&status=failed':
        { body: { ok: true, total: 0, logs: [] } },
    });

    await send(
      'get',
      `${BASE}/sends?from=2026-12-01&to=2026-12-22&status=failed`
    ).expect(200);

    expect(calls).toHaveLength(1);
  });

  it('lists who gets the push of a stage today, with how many devices', async () => {
    stubSaba({
      'GET /rules/due_day/upcoming?page=1&page_size=20': {
        body: {
          ok: true,
          date: '2026-12-22',
          total: 1,
          already_sent: 0,
          missing_contact: 2,
          upcoming: [
            {
              installment_id: 'ins-1',
              client_name: 'Ana Pérez',
              installment_number: 3,
              due_date: '2026-12-22',
              recipient: null,
              devices: 2,
              message_body: 'Vence hoy — Paga ya',
              intro_text: null,
            },
          ],
        },
      },
    });

    const response = await send(
      'get',
      `${BASE}/stages/due_day/upcoming`
    ).expect(200);

    expect(response.body.data).toMatchObject({
      missingContact: 2,
      items: [{ recipient: null, devices: 2, message: 'Vence hoy — Paga ya' }],
    });
  });

  it('sends the test and says where it went', async () => {
    stubSaba({
      'POST /templates/due_day/test': {
        body: {
          ok: true,
          channel: 'push',
          slug: 'due_day',
          to: '2 dispositivo(s)',
        },
      },
    });

    const response = await send('post', `${BASE}/stages/due_day/test`).expect(
      200
    );

    expect(response.body.data).toEqual({ to: '2 dispositivo(s)' });
  });

  it.each([
    [403, 'channel_disabled', 409, 'COLLECTION_REMINDERS_CHANNEL_DISABLED'],
    [401, 'invalid_service_key', 424, 'COLLECTION_REMINDERS_UNAVAILABLE'],
    [404, 'no_push_devices', 409, 'COLLECTION_REMINDERS_NO_DEVICES'],
    [404, 'unknown_stage', 404, 'COLLECTION_REMINDERS_STAGE_NOT_FOUND'],
    [502, 'push_rejected', 424, 'COLLECTION_REMINDERS_TEST_NOT_SENT'],
    [502, undefined, 424, 'COLLECTION_REMINDERS_UNAVAILABLE'],
    [500, undefined, 424, 'COLLECTION_REMINDERS_TEST_NOT_SENT'],
  ])(
    'turns a %i %s of the test into a %i %s',
    async (sabaStatus, sabaCode, status, code) => {
      stubSaba({
        'POST /templates/due_day/test': {
          status: sabaStatus,
          body: { ok: false, error: 'DeviceNotRegistered', code: sabaCode },
        },
      });

      const response = await send('post', `${BASE}/stages/due_day/test`).expect(
        status
      );

      expect(response.body.code).toBe(code);
      expect(response.body.error).not.toContain('DeviceNotRegistered');
    }
  );

  it('tells an agent without devices how to register one', async () => {
    stubSaba({
      'POST /templates/due_day/test': {
        status: 404,
        body: { ok: false, error: 'x', code: 'no_push_devices' },
      },
    });

    const response = await send('post', `${BASE}/stages/due_day/test`);

    expect(response.body.error).toMatch(/dispositivos registrados.*app/);
  });

  it('answers "no disponible" and not 401 when Saba is down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      })
    );

    for (const [method, path, body] of ROUTES) {
      const down = await send(method, path, body).expect(424);
      expect(down.body.code).toBe('COLLECTION_REMINDERS_UNAVAILABLE');
      expect(down.body.error).toMatch(/no están disponibles/);
    }
  });
});

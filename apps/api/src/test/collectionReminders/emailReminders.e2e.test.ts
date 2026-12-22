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

const BASE = '/collections/reminders/email';
const SABA = 'http://saba.test/api/marketing/collections/reminders/email';

type HttpMethod = 'get' | 'post' | 'put' | 'patch';

const RULE = {
  slug: 'due_minus_7',
  channel: 'email',
  label: '7 días antes',
  sort_order: 10,
  enabled: true,
  send_hour: 9,
  send_minute: 5,
  updated_at: '2026-12-20T12:00:00Z',
  updated_by: 'u-1',
};

const DRAFT = { subject: 'Tu cuota', intro: 'Hola' };

const ROUTES: [HttpMethod, string, object][] = [
  ['get', BASE, {}],
  ['get', `${BASE}/sends`, {}],
  ['get', `${BASE}/stages/due_day/upcoming`, {}],
  ['patch', BASE, { enabled: true }],
  ['patch', `${BASE}/stages/due_day`, { enabled: true }],
  ['put', `${BASE}/stages/due_day/template`, DRAFT],
  ['post', `${BASE}/stages/due_day/preview`, DRAFT],
  ['post', `${BASE}/stages/due_day/test`, {}],
];

interface SabaCall {
  method: string;
  url: string;
  body: unknown;
  headers: unknown;
}

// What both channels share (errors of Saba, timeouts) is in smsReminders.e2e.test.ts.
describe('email payment reminders', () => {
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

  /** Saba answering by `<METHOD> <path after /email>`; records what it was asked. */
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
    session('manager', ['collections:access', 'collections:email_reminders']);
    session('only-sms', ['collections:access', 'collections:sms_reminders']);
    session('no-collections', ['collections:email_reminders']);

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
        body: { ok: true, channel: { channel: 'email', enabled: true } },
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
            { slug: 'due_day', subject: 'Vence hoy', intro_text: '' },
            {
              slug: 'due_minus_7',
              subject: 'Vence en 7 días',
              intro_text: 'Te recordamos tu cuota.',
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
            subject: 'Vence en 7 días',
            intro: 'Te recordamos tu cuota.',
          },
          {
            slug: 'due_day',
            label: 'Día del pago',
            enabled: false,
            sendTime: '14:30',
            subject: 'Vence hoy',
            intro: '',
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
        body: { ok: true, channel: { channel: 'email', enabled: false } },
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

  it.each([
    ['Hola', 'Hola'],
    ['  ', ''],
  ])('saves a template in Saba, with the intro "%s"', async (intro, saved) => {
    const calls = stubSaba({
      'PUT /templates/due_day': {
        body: {
          ok: true,
          template: {
            slug: 'due_day',
            subject: 'Vence hoy',
            intro_text: saved,
          },
        },
      },
    });

    const response = await send('put', `${BASE}/stages/due_day/template`, {
      subject: ' Vence hoy ',
      intro,
    }).expect(200);

    expect(calls.map((call) => call.body)).toEqual([
      { subject: 'Vence hoy', intro_text: saved },
    ]);
    expect(response.body.data).toEqual({
      slug: 'due_day',
      subject: 'Vence hoy',
      intro: saved,
    });
  });

  it('previews a draft as Saba renders it, even without a subject yet', async () => {
    const calls = stubSaba({
      'POST /templates/due_day/preview': {
        body: { ok: true, subject: '', html: '<p>Hola</p>' },
      },
    });

    const response = await send('post', `${BASE}/stages/due_day/preview`, {
      subject: '',
      intro: 'Hola',
    }).expect(200);

    expect(calls.map((call) => call.body)).toEqual([
      { subject: '', intro_text: 'Hola' },
    ]);
    expect(response.body.data).toEqual({ subject: '', html: '<p>Hola</p>' });
  });

  it.each<[HttpMethod, string, object]>([
    ['patch', BASE, {}],
    ['patch', `${BASE}/stages/due_day`, { sendTime: '24:00' }],
    ['put', `${BASE}/stages/due_day/template`, { subject: ' ', intro: 'Hola' }],
    ['put', `${BASE}/stages/due_day/template`, { subject: 'Hola' }],
    ['post', `${BASE}/stages/due_day/preview`, {}],
    ['post', `${BASE}/stages/..%2F..%2Fsms/test`, {}],
  ])('rejects %s %s %o without asking Saba', async (method, path, body) => {
    const calls = stubSaba({});
    await send(method, path, body).expect(400);
    expect(calls).toEqual([]);
  });

  it('lists the emails sent, with the address of each one', async () => {
    stubSaba({
      'GET /logs?page=2&page_size=20': {
        body: {
          ok: true,
          total: 21,
          logs: [
            {
              id: 'log-1',
              channel: 'email',
              stage_label: 'Día del pago',
              application_id: 'app-1',
              client_name: 'Ana Pérez',
              installment_number: 3,
              message_body: 'Vence hoy',
              message_body_reconstructed: false,
              recipient: 'ana@example.com',
              status: 'sent',
              error: null,
              created_at: '2026-12-21T13:30:00+00:00',
            },
          ],
        },
      },
    });

    const response = await send('get', `${BASE}/sends?page=2`).expect(200);

    expect(response.body.data).toEqual({
      total: 21,
      items: [
        {
          id: 'log-1',
          channel: 'email',
          applicationId: 'app-1',
          clientName: 'Ana Pérez',
          installmentNumber: 3,
          stageLabel: 'Día del pago',
          recipient: 'ana@example.com',
          message: 'Vence hoy',
          messageRebuilt: false,
          status: 'sent',
          error: null,
          sentAt: '2026-12-21T13:30:00+00:00',
        },
      ],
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

  it('lists who gets the email of a stage today, with its intro', async () => {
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
              recipient: 'ana@example.com',
              message_body: 'Vence hoy',
              intro_text: 'Evita recargos.',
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
      items: [
        {
          recipient: 'ana@example.com',
          message: 'Vence hoy',
          intro: 'Evita recargos.',
        },
      ],
    });
  });

  it('sends the test and says where it went', async () => {
    stubSaba({
      'POST /templates/due_day/test': {
        body: {
          ok: true,
          channel: 'email',
          slug: 'due_day',
          to: 'prueba@saba.test',
        },
      },
    });

    const response = await send('post', `${BASE}/stages/due_day/test`).expect(
      200
    );

    expect(response.body.data).toEqual({ to: 'prueba@saba.test' });
  });

  it.each([
    [403, 'channel_disabled', 409, 'COLLECTION_REMINDERS_CHANNEL_DISABLED'],
    [401, 'invalid_service_key', 424, 'COLLECTION_REMINDERS_UNAVAILABLE'],
    [500, undefined, 424, 'COLLECTION_REMINDERS_TEST_NOT_SENT'],
  ])(
    'turns a %i %s of the test into a %i %s',
    async (sabaStatus, sabaCode, status, code) => {
      stubSaba({
        'POST /templates/due_day/test': {
          status: sabaStatus,
          body: { ok: false, error: 'SMTP 535 failed', code: sabaCode },
        },
      });

      const response = await send('post', `${BASE}/stages/due_day/test`).expect(
        status
      );

      expect(response.body.code).toBe(code);
      expect(response.body.error).not.toContain('SMTP');
    }
  );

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

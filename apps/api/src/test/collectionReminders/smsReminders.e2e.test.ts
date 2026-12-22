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

const BASE = '/collections/reminders/sms';
const REMINDERS = 'http://saba.test/api/marketing/collections/reminders';
const SABA = `${REMINDERS}/sms`;

type HttpMethod = 'get' | 'post' | 'put' | 'patch';

const RULE = {
  slug: 'due_minus_7',
  channel: 'sms',
  label: '7 días antes',
  sort_order: 10,
  enabled: true,
  send_hour: 9,
  send_minute: 5,
  updated_at: '2026-12-20T12:00:00Z',
  updated_by: 'u-1',
};

const ROUTES: [HttpMethod, string, object][] = [
  ['get', BASE, {}],
  ['patch', BASE, { enabled: true }],
  ['patch', `${BASE}/stages/due_day`, { enabled: true }],
  ['put', `${BASE}/stages/due_day/template`, { message: 'Hola' }],
  ['post', `${BASE}/stages/due_day/test`, {}],
];

interface SabaCall {
  method: string;
  url: string;
  body: unknown;
  headers: unknown;
}

describe('SMS payment reminders', () => {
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

  /** Saba answering by `<METHOD> <path after /sms, or after /reminders>`; records what it was asked. */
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
        const answer =
          answers[`${method} ${url.replace(SABA, '').replace(REMINDERS, '')}`];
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
    session('manager', ['collections:access', 'collections:sms_reminders']);
    session('no-sms', ['collections:access']);
    session('no-collections', ['collections:sms_reminders']);
    session('marketing', ['marketing:access']);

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

  describe.each(['no-sms', 'no-collections', 'marketing'])(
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

  it('reads the switch, the stages and their templates as they are in Saba', async () => {
    const calls = stubSaba({
      'GET ': {
        body: { ok: true, channel: { channel: 'sms', enabled: true } },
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
            { slug: 'due_day', body: 'Hoy vence tu pago #{numero_cuota}' },
            { slug: 'due_minus_7', body: 'Hola {nombre}' },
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
            message: 'Hola {nombre}',
          },
          {
            slug: 'due_day',
            label: 'Día del pago',
            enabled: false,
            sendTime: '14:30',
            message: 'Hoy vence tu pago #{numero_cuota}',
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
        body: { ok: true, channel: { channel: 'sms', enabled: false } },
      },
    });

    const response = await send('patch', BASE, { enabled: false }).expect(200);

    expect(response.body.data).toEqual({ enabled: false });
    expect(calls).toMatchObject([
      {
        body: { enabled: false },
        headers: { 'Content-Type': 'application/json' },
      },
    ]);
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
    expect(response.body.data).toEqual({
      slug: 'due_minus_7',
      label: '7 días antes',
      enabled: true,
      sendTime: '09:05',
      ...patch,
    });
  });

  it('saves a template in Saba', async () => {
    const calls = stubSaba({
      'PUT /templates/due_day': {
        body: { ok: true, template: { slug: 'due_day', body: 'Paga hoy' } },
      },
    });

    const response = await send('put', `${BASE}/stages/due_day/template`, {
      message: '  Paga hoy ',
    }).expect(200);

    expect(calls.map((call) => call.body)).toEqual([{ body: 'Paga hoy' }]);
    expect(response.body.data).toEqual({
      slug: 'due_day',
      message: 'Paga hoy',
    });
  });

  it('measures the 160 characters with the sample data', async () => {
    const calls = stubSaba({
      'PUT /templates/due_day': {
        body: { ok: true, template: { slug: 'due_day', body: 'x' } },
      },
    });
    const path = `${BASE}/stages/due_day/template`;

    // {nombre} takes 14 characters once filled ("Maria Gonzalez").
    await send('put', path, { message: `{nombre}${'x'.repeat(147)}` }).expect(
      400
    );
    expect(calls).toEqual([]);
    await send('put', path, { message: `{nombre}${'x'.repeat(146)}` }).expect(
      200
    );
  });

  it.each<[HttpMethod, string, object]>([
    ['patch', BASE, {}],
    ['patch', `${BASE}/stages/due_day`, {}],
    ['patch', `${BASE}/stages/due_day`, { sendTime: '24:00' }],
    ['put', `${BASE}/stages/due_day/template`, { message: '   ' }],
    ['patch', `${BASE}/stages/..%2F..%2Fpush`, { enabled: true }],
  ])('rejects %s %s %o without asking Saba', async (method, path, body) => {
    const calls = stubSaba({});
    await send(method, path, body).expect(400);
    expect(calls).toEqual([]);
  });

  it('sends the test and says where it went', async () => {
    stubSaba({
      'POST /templates/due_day/test': {
        body: {
          ok: true,
          channel: 'sms',
          slug: 'due_day',
          to: '+584120000000',
        },
      },
    });

    const response = await send('post', `${BASE}/stages/due_day/test`).expect(
      200
    );

    expect(response.body.data).toEqual({ to: '+584120000000' });
  });

  it.each([
    [403, 'channel_disabled', 409, 'COLLECTION_REMINDERS_CHANNEL_DISABLED'],
    [403, 'no_channel_permission', 403, 'COLLECTION_REMINDERS_FORBIDDEN'],
    [404, 'unknown_stage', 404, 'COLLECTION_REMINDERS_STAGE_NOT_FOUND'],
    [404, undefined, 424, 'COLLECTION_REMINDERS_UNAVAILABLE'],
    [400, 'invalid_template', 400, 'COLLECTION_REMINDERS_CHANGE_REJECTED'],
    [401, 'invalid_service_key', 424, 'COLLECTION_REMINDERS_UNAVAILABLE'],
    [401, undefined, 424, 'COLLECTION_REMINDERS_SESSION_NOT_RECOGNIZED'],
    [500, undefined, 424, 'COLLECTION_REMINDERS_TEST_NOT_SENT'],
    [503, undefined, 424, 'COLLECTION_REMINDERS_UNAVAILABLE'],
  ])(
    'turns a %i %s from Saba into a %i %s',
    async (sabaStatus, sabaCode, status, code) => {
      stubSaba({
        'POST /templates/due_day/test': {
          status: sabaStatus,
          body: { ok: false, error: 'relation "x" failed', code: sabaCode },
        },
      });

      const response = await send('post', `${BASE}/stages/due_day/test`).expect(
        status
      );

      expect(response.body.code).toBe(code);
      expect(response.body.error).not.toContain('relation');
    }
  );

  it('warns that the test may have gone out when Saba takes too long', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new DOMException('timed out', 'TimeoutError');
      })
    );

    const response = await send('post', `${BASE}/stages/due_day/test`).expect(
      424
    );
    expect(response.body.code).toBe('COLLECTION_REMINDERS_TEST_UNCONFIRMED');
    expect(response.body.error).toMatch(/pudo haber salido/);
  });

  it('answers "no disponible" and not 401 when Saba is down or changes its answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      })
    );
    const down = await send('get', BASE).expect(424);
    expect(down.body.code).toBe('COLLECTION_REMINDERS_UNAVAILABLE');
    expect(down.body.error).toMatch(/no están disponibles/);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>', { status: 200 }))
    );
    const changed = await send('get', BASE).expect(424);
    expect(changed.body.code).toBe('COLLECTION_REMINDERS_UNAVAILABLE');
  });
});

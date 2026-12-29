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
import { BulkSmsModule } from '../../modules/bulkSms/module';
import { ZodValidationPipe } from '../../shared/pipes/zodValidationPipe';
import { agent, FakeSabaAuthGateway } from '../support/fakeSabaAuth';

const BASE = '/collections/bulk-sms';
const SABA = 'http://saba.test/api/marketing/collections/bulk-sms';
const CAMPAIGN_ID = '3f2b8c1a-5d4e-4f6a-9b7c-0d1e2f3a4b5c';
const RECIPIENTS = `/campaigns/${CAMPAIGN_ID}/recipients`;

type HttpMethod = 'get' | 'post';

const READS = [`${BASE}/preview`, `${BASE}/campaigns`, `${BASE}${RECIPIENTS}`];

const SABA_CAMPAIGN = {
  id: CAMPAIGN_ID,
  message_body: 'Hola',
  status: 'running',
  recipient_total: 120,
  sent_count: 50,
  failed_count: 2,
  skipped_count: 3,
  error_message: null,
  created_by_name: 'Ana Rojas',
  started_at: '2026-12-29T14:00:01+00:00',
  finished_at: null,
  created_at: '2026-12-29T14:00:00+00:00',
};
const CAMPAIGN = {
  id: CAMPAIGN_ID,
  message: 'Hola',
  status: 'running',
  total: 120,
  sent: 50,
  failed: 2,
  skipped: 3,
  error: null,
  createdBy: 'Ana Rojas',
  createdAt: '2026-12-29T14:00:00+00:00',
};

interface SabaCall {
  method: string;
  url: string;
  body: unknown;
  headers: unknown;
}

describe('bulk SMS', () => {
  let app: INestApplication;

  function send(
    method: HttpMethod,
    path: string,
    { body, token = 'sender' }: { body?: object; token?: string } = {}
  ): request.Test {
    return request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  function start(message: unknown, token?: string): request.Test {
    return send('post', `${BASE}/campaigns`, { body: { message }, token });
  }

  /** Saba with one answer for everything; records what it was asked. */
  function stubSaba(body: unknown, status = 200): SabaCall[] {
    const calls: SabaCall[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL, init: RequestInit = {}) => {
        calls.push({
          method: init.method ?? 'GET',
          url: String(input),
          body: init.body ? JSON.parse(String(init.body)) : undefined,
          headers: init.headers,
        });
        return new Response(JSON.stringify(body), { status });
      })
    );
    return calls;
  }

  beforeAll(async () => {
    const saba = new FakeSabaAuthGateway();
    const session = (token: string, permissions: TPermission[]) =>
      saba.sessions.set(token, agent({ permissions }));
    session('sender', ['collections:access', 'collections:bulk_sms']);
    session('reader', ['collections:access']);
    session('only-bulk-sms', ['collections:bulk_sms']);
    session('marketing', ['marketing:access']);

    const moduleRef = await Test.createTestingModule({
      imports: [LoggingModule, ErrorsModule, AuthModule, BulkSmsModule],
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

  it.each(['only-bulk-sms', 'marketing'])(
    'answers 403 to everything with the session "%s"',
    async (token) => {
      const calls = stubSaba({});
      for (const path of READS) {
        const response = await send('get', path, { token }).expect(403);
        expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
      }
      await start('Hola', token).expect(403);
      expect(calls).toEqual([]);
    }
  );

  it('does not start a send without collections:bulk_sms', async () => {
    const calls = stubSaba({ campaign_id: CAMPAIGN_ID, recipient_total: 1 });
    const response = await start('Hola', 'reader').expect(403);
    expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
    expect(calls).toEqual([]);
  });

  it('previews who gets it with only the access to Cobranza', async () => {
    const calls = stubSaba({
      ok: true,
      total: 120,
      with_phone: 117,
      without_phone: 3,
      max_chars: 160,
      sample: [
        {
          application_id: 'app-1',
          client_name: 'Ana Pérez',
          phone: '584120000001',
        },
        { application_id: 'app-2', client_name: null, phone: null },
      ],
    });

    const response = await send('get', `${BASE}/preview`, {
      token: 'reader',
    }).expect(200);

    expect(response.body).toEqual({
      success: true,
      data: {
        total: 120,
        withPhone: 117,
        withoutPhone: 3,
        sample: [
          {
            applicationId: 'app-1',
            clientName: 'Ana Pérez',
            phone: '584120000001',
          },
          { applicationId: 'app-2', clientName: null, phone: null },
        ],
      },
    });
    expect(calls).toMatchObject([
      {
        method: 'GET',
        url: `${SABA}/preview`,
        headers: {
          Authorization: 'Bearer reader',
          'X-Saba-Service-Key': 'test-service-key',
        },
      },
    ]);
  });

  it('starts a send with the text as it will go out', async () => {
    const calls = stubSaba({
      ok: true,
      campaign_id: CAMPAIGN_ID,
      recipient_total: 120,
    });

    const response = await start('  ¡Hola,  José! 🎉 ').expect(202);

    expect(response.body.data).toEqual({ campaignId: CAMPAIGN_ID, total: 120 });
    expect(calls).toMatchObject([
      {
        method: 'POST',
        url: `${SABA}/campaigns`,
        body: { text: 'Hola, Jose!' },
        headers: {
          Authorization: 'Bearer sender',
          'Content-Type': 'application/json',
        },
      },
    ]);
  });

  it('lists the campaigns, page by page, with only the access to Cobranza', async () => {
    const calls = stubSaba({ ok: true, total: 21, campaigns: [SABA_CAMPAIGN] });

    const response = await send('get', `${BASE}/campaigns?page=2`, {
      token: 'reader',
    }).expect(200);

    expect(response.body.data).toEqual({ total: 21, items: [CAMPAIGN] });
    expect(calls[0]?.url).toBe(`${SABA}/campaigns?page=2&page_size=20`);
  });

  it('lists the recipients of a campaign with its progress', async () => {
    const calls = stubSaba({
      ok: true,
      campaign: SABA_CAMPAIGN,
      total: 1,
      recipients: [
        {
          id: 'r-1',
          application_id: 'app-1',
          client_name: 'Luis Paz',
          phone: '584120000002',
          status: 'failed',
          error_message: 'Sin saldo',
          sent_at: null,
          created_at: '2026-12-29T14:00:05+00:00',
        },
      ],
    });

    const response = await send(
      'get',
      `${BASE}${RECIPIENTS}?page=3&status=failed&search=${encodeURIComponent('+58 412&x=1')}`,
      { token: 'reader' }
    ).expect(200);

    expect(response.body.data).toEqual({
      campaign: CAMPAIGN,
      total: 1,
      items: [
        {
          id: 'r-1',
          clientName: 'Luis Paz',
          phone: '584120000002',
          status: 'failed',
          error: 'Sin saldo',
          createdAt: '2026-12-29T14:00:05+00:00',
        },
      ],
    });
    const { pathname, searchParams } = new URL(calls[0]?.url ?? '');
    expect(pathname).toBe(
      `/api/marketing/collections/bulk-sms/campaigns/${CAMPAIGN_ID}/recipients`
    );
    expect(Object.fromEntries(searchParams)).toEqual({
      page: '3',
      page_size: '20',
      status: 'failed',
      search: '+58 412&x=1',
    });
  });

  it.each([undefined, 123, '   ', '🎉', 'x'.repeat(161)])(
    'rejects the text %j without asking Saba',
    async (message) => {
      const calls = stubSaba({});
      await start(message).expect(400);
      expect(calls).toEqual([]);
    }
  );

  it.each([
    '/campaigns?page=0',
    '/campaigns/nope/recipients',
    '/campaigns/..%2F..%2Freminders/recipients',
    `${RECIPIENTS}?status=pending`,
    `${RECIPIENTS}?search=${'x'.repeat(81)}`,
  ])('rejects %s without asking Saba', async (path) => {
    const calls = stubSaba({});
    await send('get', `${BASE}${path}`).expect(400);
    expect(calls).toEqual([]);
  });

  it.each([
    [400, 'text_too_long', 400, 'BULK_SMS_REJECTED'],
    [401, 'invalid_service_key', 424, 'BULK_SMS_UNAVAILABLE'],
    [401, undefined, 424, 'BULK_SMS_SESSION_NOT_RECOGNIZED'],
    [403, 'no_collections_access', 403, 'BULK_SMS_FORBIDDEN'],
    [404, 'campaign_not_found', 404, 'BULK_SMS_CAMPAIGN_NOT_FOUND'],
    [404, undefined, 424, 'BULK_SMS_UNAVAILABLE'],
    [500, undefined, 424, 'BULK_SMS_UNAVAILABLE'],
  ])(
    'turns a %i %s from Saba into a %i %s',
    async (sabaStatus, sabaCode, status, code) => {
      stubSaba(
        { ok: false, error: 'relation "x" failed', code: sabaCode },
        sabaStatus
      );
      const response = await send('get', `${BASE}${RECIPIENTS}`).expect(status);
      expect(response.body.code).toBe(code);
      expect(response.body.error).not.toContain('relation');
    }
  );

  it('says there is nobody to send it to', async () => {
    stubSaba({ ok: false, code: 'empty_audience' }, 409);
    const response = await start('Hola').expect(409);
    expect(response.body.code).toBe('BULK_SMS_WITHOUT_RECIPIENTS');
  });

  it('warns that the send may have started when Saba does not confirm it', async () => {
    const answers = [
      async () => {
        throw new DOMException('timed out', 'TimeoutError');
      },
      async () => new Response('<html>', { status: 502 }),
      async () => new Response('<html>', { status: 200 }),
    ];
    for (const answer of answers) {
      vi.stubGlobal('fetch', vi.fn(answer));
      const response = await start('Hola').expect(424);
      expect(response.body.code).toBe('BULK_SMS_START_UNCONFIRMED');
      expect(response.body.error).toMatch(/pudo haber empezado/);
    }
  });

  it('answers "no disponible" when Saba is down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      })
    );
    const response = await send('get', `${BASE}/preview`).expect(424);
    expect(response.body.code).toBe('BULK_SMS_UNAVAILABLE');
  });
});

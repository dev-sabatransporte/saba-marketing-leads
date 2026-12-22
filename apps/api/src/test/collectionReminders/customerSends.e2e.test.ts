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

const APPLICATION_ID = '3f2b8c1a-5d4e-4f6a-9b7c-0d1e2f3a4b5c';
const PATH = `/collections/reminders/applications/${APPLICATION_ID}/sends`;
const SABA = `http://saba.test/api/marketing/collections/reminders/applications/${APPLICATION_ID}/logs`;

function log(channel: string, extra: object = {}): object {
  return {
    id: `log-${channel}`,
    channel,
    application_id: APPLICATION_ID,
    client_name: 'Ana Pérez',
    installment_number: 3,
    slug: 'due_day',
    stage_label: 'Día del pago',
    message_body: 'Vence hoy',
    message_body_reconstructed: false,
    recipient: null,
    status: 'sent',
    error: null,
    created_at: '2026-12-21T13:30:00+00:00',
    ...extra,
  };
}

describe('payment reminders of one customer', () => {
  let app: INestApplication;

  function read(path: string, token = 'collections'): request.Test {
    return request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${token}`);
  }

  function stubSaba(
    answer: () => Response | Promise<Response>
  ): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn(async (_url: URL, _init?: RequestInit) => answer());
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  beforeAll(async () => {
    const saba = new FakeSabaAuthGateway();
    const session = (token: string, permissions: TPermission[]) =>
      saba.sessions.set(token, agent({ permissions }));
    session('collections', ['collections:access']);
    session('only-channel', ['collections:sms_reminders']);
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

  it.each(['only-channel', 'marketing'])(
    'answers 403 to the session "%s"',
    async (token) => {
      const saba = stubSaba(() => Response.json({}));
      const response = await read(PATH, token).expect(403);
      expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
      expect(saba).not.toHaveBeenCalled();
    }
  );

  it('lists the three channels with only the access to Cobranza', async () => {
    const saba = stubSaba(() =>
      Response.json({
        ok: true,
        total: 23,
        logs: [
          log('sms', { status: 'failed', error: 'número inválido' }),
          log('email', { recipient: 'ana@example.com' }),
          log('push', { stage_label: null }),
        ],
      })
    );

    const response = await read(`${PATH}?page=2`).expect(200);

    expect(response.body.data).toMatchObject({
      total: 23,
      items: [
        { channel: 'sms', status: 'failed', error: 'número inválido' },
        { channel: 'email', recipient: 'ana@example.com' },
        { channel: 'push', applicationId: APPLICATION_ID, stageLabel: null },
      ],
    });
    const [url, init] = saba.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${SABA}?page=2&page_size=20`);
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer collections',
      'X-Saba-Service-Key': 'test-service-key',
    });
  });

  it.each([
    '/collections/reminders/applications/..%2F..%2Fsms/sends',
    '/collections/reminders/applications/app-1/sends',
    `${PATH}?page=0`,
  ])('rejects %s without asking Saba', async (path) => {
    const saba = stubSaba(() => Response.json({}));
    await read(path).expect(400);
    expect(saba).not.toHaveBeenCalled();
  });

  it('answers "no disponible" when Saba is down', async () => {
    stubSaba(() => {
      throw new TypeError('fetch failed');
    });
    const response = await read(PATH).expect(424);
    expect(response.body.code).toBe('COLLECTION_REMINDERS_UNAVAILABLE');
  });
});

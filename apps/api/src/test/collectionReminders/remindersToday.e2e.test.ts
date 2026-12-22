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

const PATH = '/collections/reminders/today';
const SABA = 'http://saba.test/api/marketing/collections/reminders/summary';

const TODAY = {
  sms: { sent: 120, failed: 4 },
  email: { sent: 85, failed: 0 },
  push: { sent: 60, failed: 2 },
};

function summary(today: object): object {
  return {
    ok: true,
    date: '2026-12-22',
    today,
    total: {
      sms: { sent: 9000, failed: 90 },
      email: { sent: 8000, failed: 80 },
      push: { sent: 7000, failed: 70 },
    },
  };
}

describe('payment reminders of today', () => {
  let app: INestApplication;

  function read(token = 'collections'): request.Test {
    return request(app.getHttpServer())
      .get(PATH)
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
      const saba = stubSaba(() => Response.json(summary(TODAY)));
      const response = await read(token).expect(403);
      expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
      expect(saba).not.toHaveBeenCalled();
    }
  );

  it("counts today's sends per channel with only the access to Cobranza", async () => {
    const saba = stubSaba(() => Response.json(summary(TODAY)));

    const response = await read().expect(200);

    expect(response.body).toEqual({
      success: true,
      data: {
        sms: { sent: 120, failed: 4 },
        email: { sent: 85, failed: 0 },
        push: { sent: 60, failed: 2 },
      },
    });
    const [url, init] = saba.mock.calls[0] ?? [];
    expect(String(url)).toBe(SABA);
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer collections',
      'X-Saba-Service-Key': 'test-service-key',
    });
  });

  it.each<[string, () => Response]>([
    [
      'is down',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
    [
      'leaves a channel out',
      () => Response.json(summary({ sms: TODAY.sms, email: TODAY.email })),
    ],
  ])('answers "no disponible" when Saba %s', async (_case, answer) => {
    stubSaba(answer);
    const response = await read().expect(424);
    expect(response.body.code).toBe('COLLECTION_REMINDERS_UNAVAILABLE');
  });
});

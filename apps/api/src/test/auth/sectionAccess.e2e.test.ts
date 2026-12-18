import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BusModule } from '../../bus.module';
import { DrizzleModule } from '../../infrastructure/database/drizzle.module';
import { ErrorsModule } from '../../infrastructure/errors/ErrorsModule';
import { LoggingModule } from '../../infrastructure/logging/LoggingModule';
import { AssistantModule } from '../../modules/assistant/module';
import { AuthModule } from '../../modules/auth/module';
import { AUTH_TOKENS } from '../../modules/auth/tokens';
import { LeadsModule } from '../../modules/leads/module';
import { WhatsAppModule } from '../../modules/whatsapp/module';
import { agent, FakeSabaAuthGateway } from '../support/fakeSabaAuth';
import {
  closeTestDb,
  resetDatabase,
  testDatabaseUrl,
} from '../support/testDatabase';

process.env.DATABASE = testDatabaseUrl();

const ID = '00000000-0000-4000-8000-000000000000';

type HttpMethod = 'get' | 'post' | 'put' | 'patch';

// Every panel route behind Mercadeo or the assistant settings.
const PANEL_ROUTES: ReadonlyArray<readonly [HttpMethod, string]> = [
  ['get', '/leads'],
  ['post', '/leads'],
  ['get', '/whatsapp/conversations'],
  ['get', '/whatsapp/conversations/counts'],
  ['get', `/whatsapp/conversations/${ID}/messages`],
  ['post', `/whatsapp/conversations/${ID}/messages`],
  ['post', `/whatsapp/conversations/${ID}/read`],
  ['put', `/whatsapp/conversations/${ID}/assistant`],
  ['post', `/whatsapp/conversations/${ID}/typing`],
  ['get', `/whatsapp/conversations/${ID}/saba-customer`],
  ['get', `/whatsapp/messages/${ID}/media`],
  ['get', '/assistant/daily-limit'],
  ['get', `/assistant/messages/${ID}/explanation`],
  ['get', '/assistant/settings'],
  ['patch', '/assistant/settings'],
  ['get', '/assistant/weekly-summary'],
];

describe('Panel access by section (Cobranza or Mercadeo)', () => {
  let app: INestApplication;
  let saba: FakeSabaAuthGateway;

  function requestAs(
    token: string,
    method: HttpMethod,
    path: string
  ): request.Test {
    return request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token}`);
  }

  beforeAll(async () => {
    saba = new FakeSabaAuthGateway();
    const moduleRef = await Test.createTestingModule({
      imports: [
        LoggingModule,
        ErrorsModule,
        DrizzleModule,
        BusModule,
        AuthModule,
        LeadsModule,
        WhatsAppModule,
        AssistantModule,
      ],
    })
      .overrideProvider(AUTH_TOKENS.SabaAuthGateway)
      .useValue(saba)
      .overrideProvider(AUTH_TOKENS.CaptchaVerifier)
      .useValue({ verify: async () => true })
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });

  beforeEach(async () => {
    await resetDatabase();
    saba.sessions.clear();
    saba.loginUser = agent();
    saba.sessions.set(
      'collections',
      agent({ permissions: ['collections:access'] })
    );
    saba.sessions.set(
      'marketing',
      agent({ permissions: ['marketing:access'] })
    );
  });

  describe('with only collections:access', () => {
    it('logs in and /me answers with it', async () => {
      saba.loginUser = agent({ permissions: ['collections:access'] });
      const login = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'cobranza@sabatransporte.com',
          password: 'secret',
          captchaToken: 'captcha',
        })
        .expect(200);
      expect(login.body.data.user.permissions).toEqual(['collections:access']);

      const me = await requestAs('collections', 'get', '/me').expect(200);
      expect(me.body.data.permissions).toEqual(['collections:access']);
    });

    it.each(PANEL_ROUTES)('%s %s answers 403', async (method, path) => {
      const response = await requestAs('collections', method, path).expect(403);
      expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
    });
  });

  describe('with only marketing:access', () => {
    it('/me answers with it', async () => {
      const me = await requestAs('marketing', 'get', '/me').expect(200);
      expect(me.body.data.permissions).toEqual(['marketing:access']);
    });

    it.each([
      '/leads',
      '/whatsapp/conversations',
      '/whatsapp/conversations/counts',
      '/assistant/daily-limit',
    ])('GET %s works as before', async (path) => {
      await requestAs('marketing', 'get', path).expect(200);
    });

    it('still needs assistant:manage for the assistant settings', async () => {
      const response = await requestAs(
        'marketing',
        'get',
        '/assistant/settings'
      ).expect(403);
      expect(response.body.code).toBe('AUTH_PERMISSION_DENIED');
    });
  });
});

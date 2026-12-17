import { describe, expect, it } from 'vitest';
import {
  classifyWebhookProbe,
  TUNNEL_NOT_CONNECTED,
  webhookVerificationUrl,
  withProgress,
} from '../../infrastructure/bootstrap/webhookStatus';

const CHALLENGE = 'probe-123';

describe('classifyWebhookProbe', () => {
  it('is ready when the API echoes the challenge back, as Meta expects', () => {
    expect(
      classifyWebhookProbe({ status: 200, body: CHALLENGE }, CHALLENGE)
    ).toEqual({ tone: 'ok', text: '✓ listo para verificar en Meta' });
  });

  it('is not ready when a 200 does not carry the challenge', () => {
    expect(
      classifyWebhookProbe({ status: 200, body: '<html>' }, CHALLENGE).tone
    ).toBe('error');
  });

  it('is still pending while nothing answers, and says why', () => {
    expect(
      classifyWebhookProbe({ error: 'ENOTFOUND' }, CHALLENGE)
    ).toMatchObject({
      tone: 'pending',
      text: expect.stringContaining('ENOTFOUND'),
    });
  });

  it('waits while Cloudflare has no connector for the tunnel yet (530)', () => {
    expect(
      classifyWebhookProbe({ status: 530, body: '' }, CHALLENGE)
    ).toMatchObject({ tone: 'pending', text: expect.stringContaining('530') });
  });

  it('waits for the API when the tunnel has nothing behind it (502)', () => {
    expect(
      classifyWebhookProbe({ status: 502, body: '' }, CHALLENGE)
    ).toMatchObject({
      tone: 'pending',
      text: expect.stringContaining('API'),
    });
  });

  it('points at the verify token when the API rejects the subscription', () => {
    expect(
      classifyWebhookProbe({ status: 403, body: '{}' }, CHALLENGE)
    ).toMatchObject({
      tone: 'error',
      text: expect.stringContaining('WHATSAPP_VERIFY_TOKEN'),
    });
  });
});

describe('withProgress', () => {
  const GIVE_UP_MS = 120_000;

  it('says how long a pending check has been trying', () => {
    expect(withProgress(TUNNEL_NOT_CONNECTED, 3, 15_400, GIVE_UP_MS)).toEqual({
      tone: 'pending',
      text: 'cloudflared todavía no se conecta a Cloudflare… intento 3, 15 s',
    });
  });

  it('asks for a restart once it has waited too long', () => {
    expect(
      withProgress(TUNNEL_NOT_CONNECTED, 25, GIVE_UP_MS, GIVE_UP_MS)
    ).toEqual({
      tone: 'error',
      text: 'cloudflared todavía no se conecta a Cloudflare tras 120 s: reinicia npm run dev',
    });
  });

  it('leaves a final answer alone', () => {
    const ready = {
      tone: 'ok',
      text: '✓ listo para verificar en Meta',
    } as const;
    expect(withProgress(ready, 9, GIVE_UP_MS * 2, GIVE_UP_MS)).toBe(ready);
  });
});

describe('webhookVerificationUrl', () => {
  it('builds the GET Meta sends, with the token escaped', () => {
    const url = new URL(
      webhookVerificationUrl(
        'https://a-b.trycloudflare.com/api/v1/whatsapp/webhook',
        'to ken&x',
        CHALLENGE
      )
    );

    expect(url.pathname).toBe('/api/v1/whatsapp/webhook');
    expect(url.searchParams.get('hub.mode')).toBe('subscribe');
    expect(url.searchParams.get('hub.verify_token')).toBe('to ken&x');
    expect(url.searchParams.get('hub.challenge')).toBe(CHALLENGE);
  });
});

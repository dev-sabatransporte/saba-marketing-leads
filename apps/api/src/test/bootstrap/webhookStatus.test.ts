import { describe, expect, it } from 'vitest';
import {
  classifyWebhookProbe,
  webhookVerificationUrl,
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

  it('is still pending while nothing answers yet', () => {
    expect(classifyWebhookProbe(null, CHALLENGE)).toMatchObject({
      tone: 'pending',
    });
  });

  it('asks for a new tunnel when Cloudflare has no connector for it (530)', () => {
    expect(
      classifyWebhookProbe({ status: 530, body: '' }, CHALLENGE)
    ).toMatchObject({
      tone: 'error',
      text: expect.stringContaining('reinicia'),
    });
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

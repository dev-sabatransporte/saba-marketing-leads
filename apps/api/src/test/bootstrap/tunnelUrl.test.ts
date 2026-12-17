import { describe, expect, it } from 'vitest';
import {
  findQuickTunnelUrl,
  namedTunnel,
  shouldOpenTunnel,
  tunnelConnectionEvent,
  whatsAppWebhookUrl,
} from '../../infrastructure/bootstrap/tunnelUrl';

describe('findQuickTunnelUrl', () => {
  it('finds the public URL in the box cloudflared prints', () => {
    const output = [
      '2026-10-09T12:00:00Z INF |  Your quick Tunnel has been created! Visit it at:  |',
      '2026-10-09T12:00:00Z INF |  https://brave-otter-sunny-lake.trycloudflare.com  |',
    ].join('\n');

    expect(findQuickTunnelUrl(output)).toBe(
      'https://brave-otter-sunny-lake.trycloudflare.com'
    );
  });

  it('ignores the API endpoint cloudflared asks for the tunnel', () => {
    expect(
      findQuickTunnelUrl('Requesting new quick Tunnel on trycloudflare.com...')
    ).toBeNull();
    expect(
      findQuickTunnelUrl('POST https://api.trycloudflare.com/tunnel')
    ).toBeNull();
  });
});

describe('shouldOpenTunnel', () => {
  it('opens only in development', () => {
    expect(shouldOpenTunnel({ NODE_ENV: 'development' })).toBe(true);
    expect(shouldOpenTunnel({ NODE_ENV: 'production' })).toBe(false);
    expect(shouldOpenTunnel({})).toBe(false);
  });
});

describe('whatsAppWebhookUrl', () => {
  it('points at the webhook route under the API prefix', () => {
    expect(whatsAppWebhookUrl('https://a-b.trycloudflare.com')).toBe(
      'https://a-b.trycloudflare.com/api/v1/whatsapp/webhook'
    );
  });
});

describe('tunnelConnectionEvent', () => {
  it('sees when the tunnel reaches Cloudflare', () => {
    expect(
      tunnelConnectionEvent(
        '2026-12-17T15:14:43Z INF Registered tunnel connection connIndex=0 location=ord14 protocol=http2'
      )
    ).toBe('connected');
  });

  it('sees when it loses that connection', () => {
    expect(
      tunnelConnectionEvent(
        '2026-12-17T15:20:00Z INF Unregistered tunnel connection connIndex=0'
      )
    ).toBe('disconnected');
    expect(
      tunnelConnectionEvent(
        '2026-12-17T15:20:00Z ERR Serve tunnel error error="timeout: no recent network activity"'
      )
    ).toBe('disconnected');
  });

  it('ignores everything else cloudflared logs', () => {
    expect(
      tunnelConnectionEvent('INF Starting metrics server on 127.0.0.1:20241')
    ).toBeNull();
  });
});

describe('namedTunnel', () => {
  it('uses the named tunnel when both its token and hostname are set', () => {
    expect(
      namedTunnel({
        CLOUDFLARE_TUNNEL_TOKEN: 'eyJh',
        DEV_TUNNEL_HOSTNAME: 'wa-local.sabatransporte.com',
      })
    ).toEqual({ token: 'eyJh', url: 'https://wa-local.sabatransporte.com' });
  });

  it('accepts the hostname pasted as a URL', () => {
    expect(
      namedTunnel({
        CLOUDFLARE_TUNNEL_TOKEN: 'eyJh',
        DEV_TUNNEL_HOSTNAME: 'https://wa-local.sabatransporte.com/',
      })?.url
    ).toBe('https://wa-local.sabatransporte.com');
  });

  it('falls back to the quick tunnel when either is missing', () => {
    expect(namedTunnel({ CLOUDFLARE_TUNNEL_TOKEN: 'eyJh' })).toBeNull();
    expect(
      namedTunnel({ DEV_TUNNEL_HOSTNAME: 'wa-local.sabatransporte.com' })
    ).toBeNull();
    expect(
      namedTunnel({ CLOUDFLARE_TUNNEL_TOKEN: ' ', DEV_TUNNEL_HOSTNAME: 'x' })
    ).toBeNull();
  });
});

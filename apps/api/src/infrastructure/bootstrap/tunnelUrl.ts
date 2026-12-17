// `cloudflared` also logs api.trycloudflare.com and docs links: only a random
// subdomain is the quick tunnel's public URL.
const QUICK_TUNNEL_URL = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/;

/** The quick tunnel's public URL, if this chunk of `cloudflared` output has it. */
export function findQuickTunnelUrl(output: string): string | null {
  return output.match(QUICK_TUNNEL_URL)?.[0] ?? null;
}

/** The tunnel only makes sense while developing against Meta's webhook. */
export function shouldOpenTunnel(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return env.NODE_ENV === 'development';
}

export function whatsAppWebhookUrl(tunnelUrl: string): string {
  return `${tunnelUrl}/api/v1/whatsapp/webhook`;
}

/**
 * `cloudflared` prints the URL before it reaches Cloudflare: the tunnel only
 * carries traffic once a connection is registered. `null` if the line says
 * neither.
 */
export function tunnelConnectionEvent(
  line: string
): 'connected' | 'disconnected' | null {
  if (/\bRegistered tunnel connection/.test(line)) return 'connected';
  if (
    /Unregistered tunnel connection|Connection terminated|Serve tunnel error/i.test(
      line
    )
  ) {
    return 'disconnected';
  }
  return null;
}

export interface NamedTunnel {
  /** Connector token of a tunnel created in Cloudflare's dashboard. */
  token: string;
  /** Its public hostname, as `https://…`, fixed across restarts. */
  url: string;
}

/**
 * A named tunnel when both its token and its hostname are set: a fixed URL on
 * the company's domain, pasted in Meta once. Otherwise, the quick tunnel.
 */
export function namedTunnel(
  env: NodeJS.ProcessEnv = process.env
): NamedTunnel | null {
  const token = env.CLOUDFLARE_TUNNEL_TOKEN?.trim();
  const hostname = env.DEV_TUNNEL_HOSTNAME?.trim()
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '');
  if (!token || !hostname) return null;
  return { token, url: `https://${hostname}` };
}

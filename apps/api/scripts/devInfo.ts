import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { Resolver } from 'node:dns';
import { request } from 'node:https';
import type { LookupFunction } from 'node:net';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { allowedOrigins } from '../src/infrastructure/bootstrap/allowedOrigins';
import {
  shouldColor,
  startupBanner,
} from '../src/infrastructure/bootstrap/startupBanner';
import {
  findQuickTunnelUrl,
  namedTunnel,
  shouldOpenTunnel,
  tunnelConnectionEvent,
  whatsAppWebhookUrl,
} from '../src/infrastructure/bootstrap/tunnelUrl';
import {
  CHECKING_WEBHOOK,
  classifyWebhookProbe,
  MISSING_VERIFY_TOKEN,
  TUNNEL_NOT_CONNECTED,
  type WebhookProbe,
  type WebhookStatus,
  webhookVerificationUrl,
  withProgress,
} from '../src/infrastructure/bootstrap/webhookStatus';
import { resolveDatabaseUrl } from '../src/infrastructure/database/databaseUrl';
import { loadSabaApiConfig } from '../src/infrastructure/saba/sabaApi';
import { loadAuthConfig } from '../src/modules/auth/infrastructure/authConfig';

/**
 * Turbo sidebar task `@repo/api#dev:info`: the same summary the API prints at
 * startup, on its own and without logs on top. It reads the same `.env` as the
 * API, so it shows what it will run against, and warns about what is missing
 * before the API crashes. In development it also keeps a Cloudflare quick
 * tunnel open so Meta can reach the WhatsApp webhook; the subdomain changes on
 * every run, so the summary shows the one to paste. Under it, a status line
 * says whether Meta can verify the webhook right now: it is checked with the
 * same GET Meta sends, and the summary is redrawn whenever the answer changes.
 */
loadEnv({ path: resolve(__dirname, '../.env'), quiet: true });

const TUNNEL_TIMEOUT_MS = 30_000;
// Quickly while it comes up; once ready, only often enough to notice a drop.
const CHECK_PENDING_MS = 5_000;
const CHECK_READY_MS = 30_000;
const PROBE_TIMEOUT_MS = 8_000;
// A quick tunnel that is not up after this will not come up on its own.
const GIVE_UP_MS = 120_000;
// Turbo's TUI emulates a terminal per task: clearing it keeps a single box.
const CLEAR_SCREEN = '\u001b[2J\u001b[3J\u001b[H';
const port = Number(process.env.PORT) || 8080;

const warnings: string[] = [];
let tunnelConnected = false;
function attempt<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch (error: unknown) {
    warnings.push(error instanceof Error ? error.message : String(error));
    return undefined;
  }
}

/**
 * Resolves with the public URL, or `undefined` (and a warning) if it never
 * comes. With a named tunnel the URL is known beforehand; the quick tunnel
 * logs a random one.
 */
function openTunnel(): Promise<string | undefined> {
  const named = namedTunnel();
  // QUIC (UDP 7844) is blocked on many office and home networks, and there
  // cloudflared hands out the URL but never connects.
  const common = ['tunnel', '--no-autoupdate', '--protocol', 'http2'];
  return new Promise((done) => {
    const tunnel = spawn(
      'cloudflared',
      named
        ? [...common, 'run']
        : [...common, '--url', `http://localhost:${port}`],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        // By env, not argv: `ps` would show the token to anyone on the machine.
        env: named
          ? { ...process.env, TUNNEL_TOKEN: named.token }
          : process.env,
      }
    );
    let settled = false;
    const settle = (url?: string, warning?: string): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (warning) warnings.push(warning);
      done(url);
    };
    const timer = setTimeout(
      () => settle(undefined, 'cloudflared no dio la URL del túnel a tiempo'),
      TUNNEL_TIMEOUT_MS
    );

    // cloudflared logs everything, the URL included, to stderr.
    tunnel.stderr.on('data', (chunk: Buffer) => {
      const output = chunk.toString();
      // Once it logs, it did start: a missing binary fails before that.
      const url = named ? named.url : findQuickTunnelUrl(output);
      if (url) settle(url);
      for (const line of output.split('\n')) {
        const event = tunnelConnectionEvent(line);
        if (event) tunnelConnected = event === 'connected';
      }
    });
    tunnel.on('error', () =>
      settle(
        undefined,
        'Sin túnel: instala cloudflared (brew install cloudflared)'
      )
    );
    tunnel.on('exit', (code) => {
      // Before the URL: still print the summary, with the reason. After it:
      // the task dies with the tunnel, so the sidebar shows it is gone.
      if (settled) process.exit(code ?? 0);
      settle(undefined, `cloudflared terminó (código ${code ?? '?'})`);
    });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
      process.on(signal, () => tunnel.kill(signal));
    }
  });
}

// Asked of public DNS: the system resolver caches the "does not exist" of a
// quick tunnel looked up before Cloudflare published it, for minutes.
const publicDns = new Resolver();
publicDns.setServers(['1.1.1.1', '8.8.8.8']);
const lookupPublicly: LookupFunction = (hostname, options, callback) => {
  publicDns.resolve4(hostname, (error, addresses) => {
    const address = addresses?.[0];
    if (error || !address) {
      callback(error ?? new Error(`sin IP para ${hostname}`), '', 4);
    } else if (options.all) {
      callback(null, [{ address, family: 4 }]);
    } else {
      callback(null, address, 4);
    }
  });
};

function probeWebhook(
  webhookUrl: string,
  verifyToken: string,
  challenge: string
): Promise<WebhookProbe> {
  return new Promise((done) => {
    const probe = request(
      webhookVerificationUrl(webhookUrl, verifyToken, challenge),
      { lookup: lookupPublicly, timeout: PROBE_TIMEOUT_MS },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => {
          body += chunk;
        });
        response.on('end', () =>
          done({ status: response.statusCode ?? 0, body })
        );
      }
    );
    probe.on('timeout', () => probe.destroy(new Error('sin respuesta')));
    probe.on('error', (error: NodeJS.ErrnoException) =>
      done({ error: error.code ?? error.message })
    );
    probe.end();
  });
}

async function checkWebhook(webhookUrl: string): Promise<WebhookStatus> {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!verifyToken) return MISSING_VERIFY_TOKEN;
  if (!tunnelConnected) return TUNNEL_NOT_CONNECTED;
  const challenge = randomUUID();
  return classifyWebhookProbe(
    await probeWebhook(webhookUrl, verifyToken, challenge),
    challenge
  );
}

async function main(): Promise<void> {
  const databaseUrl = attempt(() => resolveDatabaseUrl()) ?? null;
  // The API does not start without these: better to see it here with the reason.
  const saba = attempt(() => loadSabaApiConfig());
  attempt(() => loadAuthConfig());

  const tunnelUrl = shouldOpenTunnel() ? await openTunnel() : undefined;
  const webhookUrl = tunnelUrl ? whatsAppWebhookUrl(tunnelUrl) : undefined;
  const color = shouldColor();

  const print = (webhookStatus?: WebhookStatus, clear = false): void => {
    const banner = startupBanner({
      port,
      databaseUrl,
      panelUrl: allowedOrigins()[0],
      sabaUrl: saba?.apiUrl,
      webhookUrl,
      webhookStatus,
      warnings,
      // Turbo does not give the task a TTY, but its TUI shows colors.
      color,
    });
    console.log(clear && color ? CLEAR_SCREEN + banner : banner);
  };

  if (!webhookUrl) {
    print();
    return;
  }

  let shown = CHECKING_WEBHOOK;
  let pendingSince = Date.now();
  let tries = 0;
  print(shown);
  const check = async (): Promise<void> => {
    tries += 1;
    const checked = await checkWebhook(webhookUrl);
    if (checked.tone === 'ok') {
      pendingSince = Date.now();
      tries = 0;
    }
    const status = withProgress(
      checked,
      tries,
      Date.now() - pendingSince,
      GIVE_UP_MS
    );
    if (status.text !== shown.text) {
      shown = status;
      print(shown, true);
    }
    setTimeout(check, status.tone === 'ok' ? CHECK_READY_MS : CHECK_PENDING_MS);
  };
  void check();
}

void main();

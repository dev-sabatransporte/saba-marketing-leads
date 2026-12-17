/** What the dev tunnel answered to a subscription check like Meta's, or why nothing did. */
export type WebhookProbe = { status: number; body: string } | { error: string };

export type WebhookStatusTone = 'ok' | 'pending' | 'error';

export interface WebhookStatus {
  tone: WebhookStatusTone;
  text: string;
}

export const CHECKING_WEBHOOK: WebhookStatus = {
  tone: 'pending',
  text: 'comprobando…',
};

export const MISSING_VERIFY_TOKEN: WebhookStatus = {
  tone: 'error',
  text: 'falta WHATSAPP_VERIFY_TOKEN en apps/api/.env',
};

export const TUNNEL_NOT_CONNECTED: WebhookStatus = {
  tone: 'pending',
  text: 'cloudflared todavía no se conecta a Cloudflare…',
};

/** The same GET Meta sends when "Verificar y guardar" is pressed. */
export function webhookVerificationUrl(
  webhookUrl: string,
  verifyToken: string,
  challenge: string
): string {
  const url = new URL(webhookUrl);
  url.searchParams.set('hub.mode', 'subscribe');
  url.searchParams.set('hub.verify_token', verifyToken);
  url.searchParams.set('hub.challenge', challenge);
  return url.toString();
}

/**
 * Whether Meta can verify the webhook right now, read from what the tunnel
 * answered. Cloudflare answers 530 when no `cloudflared` is connected for the
 * hostname and 502 when `cloudflared` is up but nothing listens behind it.
 */
export function classifyWebhookProbe(
  probe: WebhookProbe,
  challenge: string
): WebhookStatus {
  if ('error' in probe) {
    return {
      tone: 'pending',
      text: `el túnel todavía no responde (${probe.error})…`,
    };
  }
  if (probe.status === 200 && probe.body === challenge) {
    return { tone: 'ok', text: '✓ listo para verificar en Meta' };
  }
  if (probe.status === 530) {
    return {
      tone: 'pending',
      text: 'Cloudflare todavía no ve el túnel (HTTP 530)…',
    };
  }
  if (probe.status === 502 || probe.status === 503 || probe.status === 504) {
    return { tone: 'pending', text: 'esperando a que arranque la API…' };
  }
  if (probe.status === 403) {
    return {
      tone: 'error',
      text: 'la API rechazó el token: revisa WHATSAPP_VERIFY_TOKEN',
    };
  }
  return { tone: 'error', text: `respuesta inesperada (HTTP ${probe.status})` };
}

/**
 * While it is still pending, says how long it has been trying, so a stuck
 * check does not look like a frozen screen. Past `giveUpAfterMs` it stops
 * being "wait a bit" and asks for a restart.
 */
export function withProgress(
  status: WebhookStatus,
  attempt: number,
  elapsedMs: number,
  giveUpAfterMs: number
): WebhookStatus {
  if (status.tone !== 'pending') return status;
  const seconds = Math.round(elapsedMs / 1000);
  if (elapsedMs >= giveUpAfterMs) {
    return {
      tone: 'error',
      text: `${status.text.replace(/…$/, '')} tras ${seconds} s: reinicia npm run dev`,
    };
  }
  return {
    tone: 'pending',
    text: `${status.text} intento ${attempt}, ${seconds} s`,
  };
}

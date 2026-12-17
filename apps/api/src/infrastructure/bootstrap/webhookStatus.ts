/** What the dev tunnel answered to a subscription check like Meta's, or `null` if nothing did. */
export interface WebhookProbe {
  status: number;
  body: string;
}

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
 * hostname (a quick tunnel that lost its connection does not come back) and
 * 502 when `cloudflared` is up but nothing listens behind it.
 */
export function classifyWebhookProbe(
  probe: WebhookProbe | null,
  challenge: string
): WebhookStatus {
  if (!probe) {
    return { tone: 'pending', text: 'el túnel todavía no responde…' };
  }
  if (probe.status === 200 && probe.body === challenge) {
    return { tone: 'ok', text: '✓ listo para verificar en Meta' };
  }
  if (probe.status === 530) {
    return {
      tone: 'error',
      text: 'túnel caído: reinicia npm run dev y pega la URL nueva en Meta',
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

import { AUTH_ERROR_CODES } from '@repo/schemas';
import { NextResponse } from 'next/server';
import { clearSessionCookies } from './sessionCookies';

/** Same shape as the API's errors, so the client handles them the same way. */
export function sessionExpiredResponse(): NextResponse {
  const response = NextResponse.json(
    {
      success: false,
      error: 'Tu sesión expiró. Inicia sesión de nuevo.',
      code: AUTH_ERROR_CODES.invalidSession,
    },
    { status: 401 }
  );
  clearSessionCookies(response.cookies);
  return response;
}

/** Seconds before retrying: the time a restart of the API usually takes. */
const RETRY_AFTER_SECONDS = '5';
const UNAVAILABLE_MESSAGE =
  'El panel no pudo conectar con la API. Intenta de nuevo en unos segundos.';

/**
 * The API did not answer (down or restarting). The cookies stay: the session
 * may still be valid, and closing it would log everyone out on every restart.
 */
export function apiUnavailableResponse(forApiCall: boolean): NextResponse {
  const headers = { 'retry-after': RETRY_AFTER_SECONDS };
  if (forApiCall) {
    return NextResponse.json(
      { success: false, error: UNAVAILABLE_MESSAGE },
      { status: 503, headers }
    );
  }
  return new NextResponse(UNAVAILABLE_MESSAGE, {
    status: 503,
    headers: { ...headers, 'content-type': 'text/plain; charset=utf-8' },
  });
}

export function forbiddenOriginResponse(): NextResponse {
  return NextResponse.json(
    { success: false, error: 'Origen no permitido.' },
    { status: 403 }
  );
}

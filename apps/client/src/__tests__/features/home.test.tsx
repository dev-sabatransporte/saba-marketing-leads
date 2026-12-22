import type { TPermission } from '@repo/schemas';
import { type HttpHandler, HttpResponse, http } from 'msw';
import React from 'react';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';
import { remindersTodayUrl } from '@/__tests__/mocks/handlers/collectionReminders.mock';
import { sessionUserWith } from '@/__tests__/mocks/handlers/session.mock';
import HomeRoute from '@/app/(app)/page';
import { server } from '../mocks/server';
import { render, screen, within } from '../test-utils/test-utils';

const COUNTS_URL = `${BACKEND_URL}/v1/whatsapp/conversations/counts`;
const WEEKLY_SUMMARY_URL = `${BACKEND_URL}/v1/assistant/weekly-summary`;

function failing(url: string): HttpHandler {
  return http.get(url, () =>
    HttpResponse.json(
      { success: false, error: 'x', code: 'INTERNAL' },
      { status: 500 }
    )
  );
}

function renderHomeWith(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
  render(<HomeRoute />);
}

/** Marks whether the panel asked for `url`. */
function watching(url: string): { requested: boolean } {
  const watched = { requested: false };
  server.use(
    http.get(url, () => {
      watched.requested = true;
      // Returns nothing: the default handler answers.
    })
  );
  return watched;
}

/** The figure next to its label. */
function figure(card: HTMLElement, label: string): string | null | undefined {
  return within(card).getByText(label).nextElementSibling?.textContent;
}

async function findCard(name: string): Promise<HTMLElement> {
  return screen.findByRole('region', { name });
}

describe('Home', () => {
  it('shows only Marketing, with the inbox counts, to marketing:access', async () => {
    const today = watching(remindersTodayUrl);
    renderHomeWith(['marketing:access']);

    const marketing = await findCard('Mercadeo');
    expect(
      await within(marketing).findByText('Chats abiertos')
    ).toBeInTheDocument();
    expect(within(marketing).getByText('12')).toBeInTheDocument();
    expect(within(marketing).getByText('Necesitan asesor')).toBeInTheDocument();
    expect(within(marketing).getByText('3')).toBeInTheDocument();
    expect(
      within(marketing).getByRole('link', { name: /ir a mercadeo/i })
    ).toHaveAttribute('href', '/marketing/chats');

    expect(screen.queryByRole('region', { name: 'Cobranza' })).toBeNull();
    expect(within(marketing).queryByText('Atendidas')).toBeNull();
    expect(today.requested).toBe(false);
  });

  it("shows only Collections, with today's reminders per channel, to collections:access", async () => {
    const counts = watching(COUNTS_URL);
    renderHomeWith(['collections:access']);

    const collections = await findCard('Cobranza');
    expect(
      within(collections).getByRole('link', { name: /ir a cobranza/i })
    ).toHaveAttribute('href', '/collections');
    expect(await within(collections).findByText('120')).toBeInTheDocument();
    expect(figure(collections, 'SMS enviados')).toBe('120');
    expect(figure(collections, 'SMS fallidos')).toBe('4');
    expect(figure(collections, 'Emails enviados')).toBe('85');
    expect(figure(collections, 'Emails fallidos')).toBe('0');
    expect(figure(collections, 'Push enviados')).toBe('60');
    expect(figure(collections, 'Push fallidos')).toBe('2');

    expect(screen.queryByRole('region', { name: 'Mercadeo' })).toBeNull();
    expect(counts.requested).toBe(false);
  });

  it('adds the assistant weekly figures with assistant:manage', async () => {
    renderHomeWith([
      'collections:access',
      'marketing:access',
      'assistant:manage',
    ]);

    expect(await findCard('Cobranza')).toBeInTheDocument();
    const marketing = await findCard('Mercadeo');
    expect(await within(marketing).findByText('Atendidas')).toBeInTheDocument();
    expect(within(marketing).getByText('40')).toBeInTheDocument();
    expect(
      within(marketing).getByText('Resueltas sin persona')
    ).toBeInTheDocument();
    expect(within(marketing).getByText('26')).toBeInTheDocument();
  });

  it('opens the page of a channel from its figures, only with its permission', async () => {
    renderHomeWith([
      'collections:access',
      'collections:sms_reminders',
      'collections:push_reminders',
    ]);

    const collections = await findCard('Cobranza');
    expect(await within(collections).findByText('120')).toBeInTheDocument();
    const hrefs = within(collections)
      .getAllByRole('link', { name: /ver recordatorios/i })
      .map((link) => link.getAttribute('href'));
    // Sent and failed of each channel; none of email.
    expect(hrefs).toEqual([
      '/collections/reminders/sms',
      '/collections/reminders/sms',
      '/collections/reminders/push',
      '/collections/reminders/push',
    ]);
    expect(figure(collections, 'Emails enviados')).toBe('85');
  });

  it('warns in the Collections card and keeps the rest when Saba fails', async () => {
    server.use(failing(remindersTodayUrl));
    renderHomeWith(['collections:access', 'marketing:access']);

    const collections = await findCard('Cobranza');
    expect(await within(collections).findByRole('alert')).toHaveTextContent(
      /no se pudieron cargar los recordatorios de hoy/i
    );
    expect(
      within(collections).getByRole('link', { name: /ir a cobranza/i })
    ).toBeInTheDocument();
    const marketing = await findCard('Mercadeo');
    expect(await within(marketing).findByText('12')).toBeInTheDocument();
  });

  it('keeps the weekly figures and warns when the counts fail', async () => {
    server.use(failing(COUNTS_URL));
    renderHomeWith(['marketing:access', 'assistant:manage']);

    const marketing = await findCard('Mercadeo');
    expect(await within(marketing).findByRole('alert')).toHaveTextContent(
      /no se pudieron cargar los chats/i
    );
    expect(await within(marketing).findByText('40')).toBeInTheDocument();
  });

  it('keeps the counts and warns when the weekly summary fails', async () => {
    server.use(failing(WEEKLY_SUMMARY_URL));
    renderHomeWith(['marketing:access', 'assistant:manage']);

    const marketing = await findCard('Mercadeo');
    expect(await within(marketing).findByRole('alert')).toHaveTextContent(
      /no se pudo cargar el resumen/i
    );
    expect(await within(marketing).findByText('12')).toBeInTheDocument();
  });
});

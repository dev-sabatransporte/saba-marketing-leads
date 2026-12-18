import type { TPermission } from '@repo/schemas';
import { type HttpHandler, HttpResponse, http } from 'msw';
import React from 'react';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';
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

async function findCard(name: string): Promise<HTMLElement> {
  return screen.findByRole('region', { name });
}

describe('Home', () => {
  it('shows only Marketing, with the inbox counts, to marketing:access', async () => {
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
  });

  it('shows only Collections, without figures, to collections:access', async () => {
    let countsRequested = false;
    server.use(
      http.get(COUNTS_URL, () => {
        countsRequested = true;
        return HttpResponse.json({
          success: true,
          data: { open: 0, needsAgent: 0 },
        });
      })
    );
    renderHomeWith(['collections:access']);

    const collections = await findCard('Cobranza');
    expect(
      within(collections).getByRole('link', { name: /ir a cobranza/i })
    ).toHaveAttribute('href', '/collections');

    expect(screen.queryByRole('region', { name: 'Mercadeo' })).toBeNull();
    expect(countsRequested).toBe(false);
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

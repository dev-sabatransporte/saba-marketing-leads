import type { TPermission } from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';
import {
  sessionUserFixture,
  sessionUserWith,
} from '@/__tests__/mocks/handlers/session.mock';
import { SessionAppShell } from '@/features/auth/ui/layouts/SessionAppShell';
import { server } from '../mocks/server';
import { render, screen, userEvent, waitFor } from '../test-utils/test-utils';

let pathname = '/';
jest.mock('next/navigation', () => ({
  usePathname: () => pathname,
}));

const assign = jest.fn();
jest.mock('@/lib/session/reloadIn', () => ({
  reloadIn: (path: string) => assign(path),
}));

beforeAll(() => {
  // jsdom has no matchMedia (the sidebar uses it to detect mobile).
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
});

function asUserWith(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
}

function renderShell(defaultOpen = true): void {
  render(
    <SessionAppShell defaultOpen={defaultOpen}>
      <p>contenido</p>
    </SessionAppShell>
  );
}

describe('AppShell', () => {
  beforeEach(() => {
    pathname = '/';
    assign.mockClear();
  });

  it('shows Marketing to whoever has marketing:access and highlights the current route', async () => {
    pathname = '/marketing/chats';
    renderShell();

    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute(
      'href',
      '/'
    );
    const chats = await screen.findByRole('link', { name: 'Chats' });
    expect(chats).toHaveAttribute('href', '/marketing/chats');
    expect(chats).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('link', { name: 'Leads' })).toHaveAttribute(
      'href',
      '/marketing/leads'
    );
    expect(screen.getByText('Mercadeo')).toBeInTheDocument();
    expect(screen.queryByText('Cobranza')).not.toBeInTheDocument();
    expect(screen.getByText('contenido')).toBeInTheDocument();
  });

  it('hides the settings without assistant:manage', async () => {
    renderShell();

    await screen.findByText('Angel Hernández');
    expect(
      screen.queryByRole('link', { name: 'Ajustes' })
    ).not.toBeInTheDocument();
  });

  it('shows only Collections to whoever has collections:access', async () => {
    asUserWith(['collections:access']);
    pathname = '/collections';
    renderShell();

    const summary = await screen.findByRole('link', { name: 'Resumen' });
    expect(summary).toHaveAttribute('href', '/collections');
    expect(summary).toHaveAttribute('data-active', 'true');
    expect(screen.getByText('Cobranza')).toBeInTheDocument();
    expect(screen.queryByText('Mercadeo')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Chats' })
    ).not.toBeInTheDocument();
  });

  it('highlights only the SMS reminders on their screen, not the summary', async () => {
    asUserWith(['collections:access', 'collections:sms_reminders']);
    pathname = '/collections/reminders/sms';
    renderShell();

    expect(
      await screen.findByRole('link', { name: 'Recordatorios por SMS' })
    ).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('link', { name: 'SMS masivo' })).toHaveAttribute(
      'data-active',
      'false'
    );
    expect(screen.getByRole('link', { name: 'Resumen' })).toHaveAttribute(
      'data-active',
      'false'
    );
  });

  it('unfolds the reminders under one name, and folds them back', async () => {
    asUserWith([
      'collections:access',
      'collections:sms_reminders',
      'collections:push_reminders',
    ]);
    renderShell();

    const submenu = await screen.findByRole('button', {
      name: 'Notificaciones',
    });
    expect(submenu).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: 'SMS' })
    ).not.toBeInTheDocument();

    await userEvent.click(submenu);
    expect(submenu).toHaveAttribute('aria-expanded', 'true');
    const sms = screen.getByRole('button', { name: 'SMS' });
    expect(sms).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(sms);
    expect(sms).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('link', { name: 'Recordatorios por SMS' })
    ).toHaveAttribute('href', '/collections/reminders/sms');
    expect(screen.getByRole('link', { name: 'SMS masivo' })).toHaveAttribute(
      'href',
      '/collections/bulk-sms'
    );
    expect(screen.getByRole('link', { name: 'Push' })).toHaveAttribute(
      'href',
      '/collections/reminders/push'
    );
    expect(
      screen.queryByRole('link', { name: 'Email' })
    ).not.toBeInTheDocument();

    await userEvent.click(submenu);
    expect(
      screen.queryByRole('button', { name: 'SMS' })
    ).not.toBeInTheDocument();
  });

  it('highlights the submenu while it hides the current page', async () => {
    asUserWith(['collections:access', 'collections:sms_reminders']);
    pathname = '/collections/reminders/sms';
    renderShell();

    const submenu = await screen.findByRole('button', {
      name: 'Notificaciones',
    });
    expect(submenu).toHaveAttribute('data-active', 'false');
    await userEvent.click(submenu);
    expect(submenu).toHaveAttribute('data-active', 'true');
  });

  it('unfolds both levels on the bulk SMS screen, and highlights SMS when folded', async () => {
    asUserWith(['collections:access']);
    pathname = '/collections/bulk-sms';
    renderShell();

    expect(
      await screen.findByRole('link', { name: 'SMS masivo' })
    ).toHaveAttribute('data-active', 'true');
    const sms = screen.getByRole('button', { name: 'SMS' });
    expect(sms).toHaveAttribute('data-active', 'false');
    await userEvent.click(sms);
    expect(sms).toHaveAttribute('data-active', 'true');
  });

  it('opens the sidebar to unfold a submenu when only icons show', async () => {
    asUserWith(['collections:access', 'collections:sms_reminders']);
    renderShell(false);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Notificaciones' })
    );

    expect(screen.getByRole('button', { name: 'SMS' })).toBeInTheDocument();
  });

  it('shows both sections to whoever has both accesses', async () => {
    asUserWith(['collections:access', 'marketing:access']);
    renderShell();

    expect(await screen.findByText('Cobranza')).toBeInTheDocument();
    expect(screen.getByText('Mercadeo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Resumen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chats' })).toBeInTheDocument();
  });

  it('shows the settings to whoever has assistant:manage', async () => {
    asUserWith(['marketing:access', 'assistant:manage']);
    pathname = '/marketing/settings';
    renderShell();

    const settings = await screen.findByRole('link', { name: 'Ajustes' });
    expect(settings).toHaveAttribute('href', '/marketing/settings');
    expect(settings).toHaveAttribute('data-active', 'true');
  });

  it('shows who holds the session', async () => {
    renderShell();

    expect(await screen.findByText('Angel Hernández')).toBeInTheDocument();
    expect(
      screen.getByText('angel.hernandez@sabatransporte.com')
    ).toBeInTheDocument();
    expect(screen.getByText('Administrador')).toBeInTheDocument();
  });

  it('ends the session and goes back to the login', async () => {
    let closed = false;
    server.use(
      http.post('http://localhost/api/session/logout', () => {
        closed = true;
        return new HttpResponse(null, { status: 204 });
      })
    );
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/login'));
    expect(closed).toBe(true);
  });
});

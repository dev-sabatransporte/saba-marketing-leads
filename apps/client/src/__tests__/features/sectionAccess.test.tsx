import type { TPermission } from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import React from 'react';
import { BACKEND_URL } from '@/__tests__/mocks/backendUrl';
import {
  sessionUserFixture,
  sessionUserWith,
} from '@/__tests__/mocks/handlers/session.mock';
import CollectionsLayout from '@/app/(app)/collections/layout';
import CollectionsRoute from '@/app/(app)/collections/page';
import MarketingLayout from '@/app/(app)/marketing/layout';
import { server } from '../mocks/server';
import { render, screen, waitFor } from '../test-utils/test-utils';

const replace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

function withPermissions(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
}

function renderMarketing(): void {
  render(
    <MarketingLayout>
      <p>pantalla de mercadeo</p>
    </MarketingLayout>
  );
}

function renderCollections(): void {
  render(
    <CollectionsLayout>
      <CollectionsRoute />
    </CollectionsLayout>
  );
}

describe('section access', () => {
  beforeEach(() => replace.mockClear());

  it('opens Marketing with marketing:access', async () => {
    withPermissions(['marketing:access']);
    renderMarketing();

    expect(await screen.findByText('pantalla de mercadeo')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('sends to Home whoever opens Marketing without marketing:access', async () => {
    withPermissions(['collections:access']);
    renderMarketing();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByText('pantalla de mercadeo')).not.toBeInTheDocument();
  });

  it('opens Collections, still coming soon, with collections:access', async () => {
    withPermissions(['collections:access']);
    renderCollections();

    expect(
      await screen.findByRole('heading', { name: 'Cobranza' })
    ).toBeInTheDocument();
    expect(screen.getByText('Próximamente')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('sends to Home whoever opens Collections without collections:access', async () => {
    withPermissions(['marketing:access', 'assistant:manage']);
    renderCollections();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByText('Próximamente')).not.toBeInTheDocument();
  });

  it('sends to Home if the session user cannot be loaded', async () => {
    server.use(
      http.get(`${BACKEND_URL}/v1/me`, () =>
        HttpResponse.json(
          { success: false, error: 'x', code: 'INTERNAL' },
          { status: 500 }
        )
      )
    );
    renderMarketing();

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByText('pantalla de mercadeo')).not.toBeInTheDocument();
  });

  it('opens both sections with both accesses', async () => {
    withPermissions(['collections:access', 'marketing:access']);
    renderMarketing();
    renderCollections();

    expect(await screen.findByText('pantalla de mercadeo')).toBeInTheDocument();
    expect(await screen.findByText('Próximamente')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

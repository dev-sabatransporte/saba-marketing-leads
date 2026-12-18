import type { TPermission } from '@repo/schemas';
import React from 'react';
import { sessionUserWith } from '@/__tests__/mocks/handlers/session.mock';
import StatusRoute from '@/app/(app)/marketing/settings/status/page';
import { databaseDownHandler } from '../mocks/handlers/health.mock';
import { server } from '../mocks/server';
import { render, screen } from '../test-utils/test-utils';

function renderStatusWith(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
  render(<StatusRoute />);
}

/**
 * Walks the panel's full path: HTTP intercepted by MSW → parsing with the
 * shared @repo/schemas schema → domain model → screen.
 *
 * Queries are case-sensitive: `operativa` is the summary line and `Operativa`
 * the dependency label.
 */
describe('system status page', () => {
  it('shows the API as operational and its dependencies', async () => {
    renderStatusWith(['marketing:access', 'assistant:manage']);

    expect(await screen.findByText('operativa')).toBeInTheDocument();
    expect(await screen.findByText('Base de datos')).toBeInTheDocument();
    expect(await screen.findByText('Operativa')).toBeInTheDocument();
    expect(await screen.findByText('2 ms')).toBeInTheDocument();
  });

  it('tells apart a dependency that is down from an unreachable API', async () => {
    server.use(databaseDownHandler);
    renderStatusWith(['marketing:access', 'assistant:manage']);

    expect(await screen.findByText('con fallas')).toBeInTheDocument();
    expect(await screen.findByText('Caída')).toBeInTheDocument();
    expect(screen.queryByText(/no se pudo contactar/i)).not.toBeInTheDocument();
  });

  it('is behind assistant:manage, like the rest of the settings', async () => {
    renderStatusWith(['marketing:access']);

    expect(
      await screen.findByText('No tienes acceso a esta sección')
    ).toBeInTheDocument();
    expect(screen.queryByText('Estado del sistema')).not.toBeInTheDocument();
  });
});

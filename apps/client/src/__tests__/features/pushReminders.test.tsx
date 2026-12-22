import type { TPermission } from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import React from 'react';
import {
  pushRemindersFixture,
  pushRemindersUrl,
} from '@/__tests__/mocks/handlers/collectionReminders.mock';
import { sessionUserWith } from '@/__tests__/mocks/handlers/session.mock';
import CollectionsLayout from '@/app/(app)/collections/layout';
import PushRemindersRoute from '@/app/(app)/collections/reminders/push/page';
import { server } from '../mocks/server';
import {
  fireEvent,
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from '../test-utils/test-utils';

const replace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

const MANAGER: TPermission[] = [
  'collections:access',
  'collections:push_reminders',
];

function renderAs(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
  render(
    <CollectionsLayout>
      <PushRemindersRoute />
    </CollectionsLayout>
  );
}

/** Answers `method url` with `data` and records the bodies it got. */
function answer(
  method: 'patch' | 'put' | 'post',
  path: string,
  data: object
): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http[method](`${pushRemindersUrl}${path}`, async ({ request }) => {
      const text = await request.text();
      bodies.push(text ? JSON.parse(text) : undefined);
      return HttpResponse.json({ success: true, data });
    })
  );
  return bodies;
}

function fail(
  method: 'get' | 'put' | 'post',
  path: string,
  error: string
): void {
  server.use(
    http[method](`${pushRemindersUrl}${path}`, () =>
      HttpResponse.json({ success: false, code: 'X', error }, { status: 424 })
    )
  );
}

// What every channel shares (send time, drafts, switches) is in smsReminders.test.tsx.
describe('push reminders page', () => {
  beforeEach(() => replace.mockClear());

  it.each<[string, TPermission[]]>([
    [
      'collections:push_reminders',
      ['collections:access', 'collections:sms_reminders'],
    ],
    ['collections:access', ['marketing:access', 'collections:push_reminders']],
  ])('sends to Home without %s, and asks the API nothing', async (_, held) => {
    let asked = false;
    server.use(
      http.get(pushRemindersUrl, () => {
        asked = true;
        return HttpResponse.json({
          success: true,
          data: pushRemindersFixture(),
        });
      })
    );
    renderAs(held);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(
      screen.queryByRole('heading', { name: 'Recordatorios por push' })
    ).not.toBeInTheDocument();
    expect(asked).toBe(false);
  });

  it('shows the switch, the stages and the template as they are in Saba', async () => {
    renderAs(MANAGER);

    expect(
      await screen.findByRole('switch', { name: 'Servicio push activo' })
    ).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Activo' })).toBeChecked();
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('09:00');
    expect(screen.getByLabelText('Título')).toHaveValue(
      'Tu cuota #{numero_cuota}'
    );
    expect(screen.getByLabelText('Mensaje')).toHaveValue(
      'Hola {nombre}, vence el {fecha_vencimiento}.'
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Día del pago 14:30 · OFF' })
    );
    expect(screen.getByLabelText('Título')).toHaveValue('Hoy vence tu cuota');
    expect(screen.getByLabelText('Mensaje')).toHaveValue(
      'Paga {monto} en la app.'
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it('switches the channel off, which blocks the test', async () => {
    const bodies = answer('patch', '', { enabled: false });
    renderAs(MANAGER);

    const channel = await screen.findByRole('switch', {
      name: /^Servicio push/,
    });
    const test = screen.getByRole('button', { name: 'Probar en mi teléfono' });
    expect(test).toBeEnabled();
    await userEvent.click(channel);

    await waitFor(() => expect(channel).not.toBeChecked());
    expect(bodies).toEqual([{ enabled: false }]);
    expect(test).toBeDisabled();
    expect(
      screen.getByText(
        /^El servicio push está apagado.*siguen saliendo los avisos push antiguos \(día del pago, 3 y 7 días antes\)/
      )
    ).toBeInTheDocument();
  });

  it('switches a stage and changes its time in the push channel', async () => {
    const [stage] = pushRemindersFixture().stages;
    const bodies: unknown[] = [];
    server.use(
      http.patch(
        `${pushRemindersUrl}/stages/due_minus_7`,
        async ({ request }) => {
          const patch = (await request.json()) as object;
          bodies.push(patch);
          return HttpResponse.json({
            success: true,
            data: { ...stage, ...patch },
          });
        }
      )
    );
    renderAs(MANAGER);

    const toggle = await screen.findByRole('switch', { name: 'Activo' });
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    const time = screen.getByLabelText('Hora (Caracas)');
    fireEvent.change(time, { target: { value: '16:45' } });
    fireEvent.blur(time);

    expect(
      await screen.findByRole('button', { name: '7 días antes 16:45 · OFF' })
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ enabled: false }, { sendTime: '16:45' }]);
  });

  it('shows how many pushes went out and how many failed', async () => {
    renderAs(MANAGER);

    expect(await screen.findByText('4.321')).toBeInTheDocument();
    expect(screen.getByText('Push enviadas')).toBeInTheDocument();
    expect(screen.getByText('Push fallidas')).toBeInTheDocument();
    expect(await screen.findByText('Push enviados (0)')).toBeInTheDocument();
  });

  it('previews the lock screen at the send time of the stage', async () => {
    renderAs(MANAGER);

    expect(await screen.findByText('09:00')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /^Día del pago/ })
    );
    expect(screen.getByText('14:30')).toBeInTheDocument();
  });

  it('lists who gets the push of the chosen stage today', async () => {
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Por enviar' })
    );
    const row = (await screen.findByText('Luis Rojas')).closest('tr');
    expect(row).toHaveTextContent(
      /Tu cuota #5 — Hola Luis2 dispositivos#529\/12\/2026$/
    );
    expect(
      screen.getByText(
        'Hoy 22/12/2026, a las 09:00 (Caracas) · 3 sin dispositivo'
      )
    ).toBeInTheDocument();
  });

  it('updates the preview and the counts while typing, and saves', async () => {
    const bodies = answer('put', '/stages/due_minus_7/template', {
      slug: 'due_minus_7',
      title: 'Hola {nombre}',
      message: 'Paga {monto}',
    });
    renderAs(MANAGER);

    const title = await screen.findByLabelText('Título');
    const message = screen.getByLabelText('Mensaje');
    const save = screen.getByRole('button', { name: 'Guardar' });
    const preview = screen.getByTestId('push-preview');
    expect(save).toBeDisabled();
    expect(within(preview).getByText('Tu cuota #3')).toBeInTheDocument();
    expect(
      within(preview).getByText('Hola Maria, vence el 25/11/2026.')
    ).toBeInTheDocument();

    fireEvent.change(title, { target: { value: 'Hola {nombre} ' } });
    fireEvent.change(message, { target: { value: 'Paga {monto}' } });
    expect(within(preview).getByText('Hola Maria')).toBeInTheDocument();
    expect(within(preview).getByText('Paga $120.00')).toBeInTheDocument();
    expect(screen.getByText('Vista previa: 10/65')).toBeInTheDocument();
    expect(screen.getByText('Vista previa: 12/178')).toBeInTheDocument();
    // The test sends what is saved, not the draft.
    expect(
      screen.getByRole('button', { name: 'Probar en mi teléfono' })
    ).toBeDisabled();

    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    expect(await screen.findByText('Plantilla guardada.')).toBeInTheDocument();
    expect(bodies).toEqual([
      { title: 'Hola {nombre}', message: 'Paga {monto}' },
    ]);
    expect(title).toHaveValue('Hola {nombre}');
    expect(save).toBeDisabled();
  });

  it.each([
    ['Título', 65, 'Vista previa: 66/65'],
    ['Mensaje', 178, 'Vista previa: 179/178'],
  ])(
    'does not save a %s over %i characters once filled',
    async (label, max, count) => {
      renderAs(MANAGER);

      // {nombre} counts as the 5 letters of "Maria".
      fireEvent.change(await screen.findByLabelText(label), {
        target: { value: `{nombre}${'x'.repeat(max - 4)}` },
      });

      expect(
        await screen.findByText(new RegExp(`no puede pasar de ${max}`))
      ).toBeInTheDocument();
      expect(screen.getByText(count)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    }
  );

  it('explains why there is no test for an agent without devices', async () => {
    fail(
      'post',
      '/stages/due_minus_7/test',
      'Tu usuario no tiene dispositivos registrados.'
    );
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Probar en mi teléfono' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'no tiene dispositivos registrados'
    );
  });

  it('keeps the draft when saving fails', async () => {
    fail('put', '/stages/due_minus_7/template', 'No están disponibles.');
    renderAs(MANAGER);

    const title = await screen.findByLabelText('Título');
    fireEvent.change(title, { target: { value: 'Nuevo' } });
    const save = screen.getByRole('button', { name: 'Guardar' });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    expect(
      await screen.findByText('No están disponibles.')
    ).toBeInTheDocument();
    expect(title).toHaveValue('Nuevo');
    expect(save).toBeEnabled();
  });

  it('sends a test of the chosen stage and says where it went', async () => {
    const bodies = answer('post', '/stages/due_day/test', {
      to: '2 dispositivo(s)',
    });
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: /^Día del pago/ })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Probar en mi teléfono' })
    );

    expect(
      await screen.findByText('Prueba enviada a 2 dispositivo(s).')
    ).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
  });

  it('says it is not available when Saba is down, without leaving the page', async () => {
    fail('get', '', 'Los recordatorios de pago no están disponibles.');
    renderAs(MANAGER);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'no están disponibles'
    );
    expect(replace).not.toHaveBeenCalled();
  });
});

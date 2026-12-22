import type { TPermission } from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import React from 'react';
import {
  smsRemindersFixture,
  smsRemindersUrl,
} from '@/__tests__/mocks/handlers/collectionReminders.mock';
import { sessionUserWith } from '@/__tests__/mocks/handlers/session.mock';
import CollectionsLayout from '@/app/(app)/collections/layout';
import SmsRemindersRoute from '@/app/(app)/collections/reminders/sms/page';
import { server } from '../mocks/server';
import {
  fireEvent,
  render,
  screen,
  userEvent,
  waitFor,
} from '../test-utils/test-utils';

const replace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}));

const MANAGER: TPermission[] = [
  'collections:access',
  'collections:sms_reminders',
];

function renderAs(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
  render(
    <CollectionsLayout>
      <SmsRemindersRoute />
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
    http[method](`${smsRemindersUrl}${path}`, async ({ request }) => {
      const text = await request.text();
      bodies.push(text ? JSON.parse(text) : undefined);
      return HttpResponse.json({ success: true, data });
    })
  );
  return bodies;
}

function fail(
  method: 'get' | 'patch' | 'put' | 'post',
  path: string,
  status: number,
  error: string
): void {
  server.use(
    http[method](`${smsRemindersUrl}${path}`, () =>
      HttpResponse.json({ success: false, code: 'X', error }, { status })
    )
  );
}

describe('SMS reminders page', () => {
  beforeEach(() => replace.mockClear());

  it.each<[string, TPermission[]]>([
    ['collections:sms_reminders', ['collections:access']],
    ['collections:access', ['marketing:access', 'collections:sms_reminders']],
  ])('sends to Home without %s, and asks the API nothing', async (_, held) => {
    let asked = false;
    server.use(
      http.get(smsRemindersUrl, () => {
        asked = true;
        return HttpResponse.json({
          success: true,
          data: smsRemindersFixture(),
        });
      })
    );
    renderAs(held);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(
      screen.queryByRole('heading', { name: 'Recordatorios por SMS' })
    ).not.toBeInTheDocument();
    expect(asked).toBe(false);
  });

  it('shows the switch, the stages and the template as they are in Saba', async () => {
    renderAs(MANAGER);

    expect(
      await screen.findByRole('switch', { name: /^Servicio SMS/ })
    ).toBeChecked();
    expect(
      screen.getByRole('button', { name: '7 días antes 09:00 · ON' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('switch', { name: 'Activo' })).toBeChecked();
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('09:00');
    expect(screen.getByLabelText('Mensaje')).toHaveValue(
      'Hola {nombre}, tu pago #{numero_cuota} vence en 7 días.'
    );
    expect(replace).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Día del pago 14:30 · OFF' })
    );
    expect(screen.getByRole('switch', { name: 'Activo' })).not.toBeChecked();
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('14:30');
    expect(screen.getByLabelText('Mensaje')).toHaveValue(
      'Hoy vence tu pago de {monto}.'
    );
  });

  it('switches the channel off, which blocks the test', async () => {
    const bodies = answer('patch', '', { enabled: false });
    renderAs(MANAGER);

    const channel = await screen.findByRole('switch', {
      name: /^Servicio SMS/,
    });
    const test = screen.getByRole('button', { name: 'Probar este SMS' });
    expect(test).toBeEnabled();
    await userEvent.click(channel);

    await waitFor(() => expect(channel).not.toBeChecked());
    expect(bodies).toEqual([{ enabled: false }]);
    expect(test).toBeDisabled();
    expect(
      screen.getByText(/no sale ningún recordatorio ni prueba/)
    ).toBeInTheDocument();
  });

  it('switches a stage on', async () => {
    const [, stage] = smsRemindersFixture().stages;
    const bodies = answer('patch', '/stages/due_day', {
      ...stage,
      enabled: true,
    });
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: /^Día del pago/ })
    );
    const toggle = screen.getByRole('switch', { name: 'Activo' });
    await userEvent.click(toggle);

    await waitFor(() => expect(toggle).toBeChecked());
    expect(bodies).toEqual([{ enabled: true }]);
    expect(
      screen.getByRole('button', { name: 'Día del pago 14:30 · ON' })
    ).toBeInTheDocument();
  });

  it('saves the send time on leaving the field, only if it changed', async () => {
    const [stage] = smsRemindersFixture().stages;
    const bodies = answer('patch', '/stages/due_minus_7', {
      ...stage,
      sendTime: '16:45',
    });
    renderAs(MANAGER);

    const time = await screen.findByLabelText('Hora (Caracas)');
    fireEvent.blur(time);
    fireEvent.change(time, { target: { value: '16:45' } });
    expect(bodies).toEqual([]);
    fireEvent.blur(time);

    await waitFor(() => expect(bodies).toEqual([{ sendTime: '16:45' }]));
    await waitFor(() =>
      expect(screen.getByLabelText('Hora (Caracas)')).toBeEnabled()
    );
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('16:45');
  });

  it('keeps the click on the switch that leaves the time field', async () => {
    const [stage] = smsRemindersFixture().stages;
    const bodies: unknown[] = [];
    let answerTime = (): void => undefined;
    const timeHeld = new Promise<void>((resolve) => {
      answerTime = resolve;
    });
    server.use(
      http.patch(
        `${smsRemindersUrl}/stages/due_minus_7`,
        async ({ request }) => {
          const patch = (await request.json()) as object;
          bodies.push(patch);
          if ('sendTime' in patch) await timeHeld;
          return HttpResponse.json({
            success: true,
            data: { ...stage, ...patch },
          });
        }
      )
    );
    renderAs(MANAGER);

    const time = await screen.findByLabelText('Hora (Caracas)');
    const toggle = screen.getByRole('switch', { name: 'Activo' });
    fireEvent.change(time, { target: { value: '16:45' } });
    fireEvent.blur(time);
    await waitFor(() => expect(time).toBeDisabled());
    expect(toggle).toBeEnabled();
    await userEvent.click(toggle);

    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(bodies).toEqual([{ sendTime: '16:45' }, { enabled: false }]);
    // The time's late answer still says the stage is on: it must not undo it.
    answerTime();
    await waitFor(() =>
      expect(screen.getByLabelText('Hora (Caracas)')).toBeEnabled()
    );
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('16:45');
    expect(toggle).not.toBeChecked();
  });

  it('shows a template changed elsewhere, without touching a draft', async () => {
    renderAs(MANAGER);
    const message = await screen.findByLabelText('Mensaje');

    async function changeElsewhere(text: string): Promise<void> {
      let asked = false;
      const reminders = smsRemindersFixture();
      reminders.stages = reminders.stages.map((stage) => ({
        ...stage,
        message: text,
      }));
      server.use(
        http.get(smsRemindersUrl, () => {
          asked = true;
          return HttpResponse.json({ success: true, data: reminders });
        })
      );
      fireEvent(window, new Event('visibilitychange'));
      await waitFor(() => expect(asked).toBe(true));
    }

    await changeElsewhere('Texto de otra persona');
    await waitFor(() => expect(message).toHaveValue('Texto de otra persona'));

    fireEvent.change(message, { target: { value: 'Mi borrador' } });
    await changeElsewhere('Otro cambio');
    await screen.findByText('Guarda la plantilla para probarla.');
    expect(message).toHaveValue('Mi borrador');
  });

  it('goes back to the saved time if Saba does not save the new one', async () => {
    fail('patch', '/stages/due_minus_7', 424, 'No están disponibles.');
    renderAs(MANAGER);

    const time = await screen.findByLabelText('Hora (Caracas)');
    fireEvent.change(time, { target: { value: '16:45' } });
    fireEvent.blur(time);

    expect(
      await screen.findByText('7 días antes: No están disponibles.')
    ).toBeInTheDocument();
    expect(time).toHaveValue('09:00');
  });

  it('tells that a time was not saved after moving on to another stage', async () => {
    fail('patch', '/stages/due_minus_7', 424, 'No están disponibles.');
    renderAs(MANAGER);

    const time = await screen.findByLabelText('Hora (Caracas)');
    fireEvent.change(time, { target: { value: '16:45' } });
    await userEvent.click(time);
    await userEvent.click(
      screen.getByRole('button', { name: /^Día del pago/ })
    );

    expect(
      await screen.findByText('7 días antes: No están disponibles.')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('14:30');
  });

  it('saves only the time on Enter, not the template draft', async () => {
    const [stage] = smsRemindersFixture().stages;
    const times = answer('patch', '/stages/due_minus_7', {
      ...stage,
      sendTime: '16:45',
    });
    const templates = answer('put', '/stages/due_minus_7/template', {
      slug: 'due_minus_7',
      message: 'Mi borrador',
    });
    renderAs(MANAGER);

    fireEvent.change(await screen.findByLabelText('Mensaje'), {
      target: { value: 'Mi borrador' },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
    );
    const time = screen.getByLabelText('Hora (Caracas)');
    await userEvent.click(time);
    fireEvent.change(time, { target: { value: '16:45' } });
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(times).toEqual([{ sendTime: '16:45' }]));
    expect(templates).toEqual([]);
    expect(screen.getByLabelText('Mensaje')).toHaveValue('Mi borrador');
  });

  it('updates the preview and the count while typing, and saves', async () => {
    const bodies = answer('put', '/stages/due_minus_7/template', {
      slug: 'due_minus_7',
      message: 'Hola {nombre}',
    });
    renderAs(MANAGER);

    const message = await screen.findByLabelText('Mensaje');
    const save = screen.getByRole('button', { name: 'Guardar' });
    expect(save).toBeDisabled();
    expect(screen.getByTestId('sms-preview')).toHaveTextContent(
      'Hola Maria Gonzalez, tu pago #3 vence en 7 días.'
    );

    fireEvent.change(message, { target: { value: 'Hola {nombre} ' } });
    expect(screen.getByTestId('sms-preview')).toHaveTextContent(
      /^Hola Maria Gonzalez$/
    );
    expect(screen.getByText('Vista previa: 19/160')).toBeInTheDocument();
    // The test sends what is saved, not the draft.
    expect(
      screen.getByRole('button', { name: 'Probar este SMS' })
    ).toBeDisabled();

    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    expect(await screen.findByText('Plantilla guardada.')).toBeInTheDocument();
    expect(bodies).toEqual([{ message: 'Hola {nombre}' }]);
    expect(message).toHaveValue('Hola {nombre}');
    expect(save).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Probar este SMS' })
    ).toBeEnabled();

    fireEvent.change(message, { target: { value: 'Otro' } });
    expect(screen.queryByText('Plantilla guardada.')).not.toBeInTheDocument();
  });

  it('does not save a message over 160 characters once filled', async () => {
    renderAs(MANAGER);

    const message = await screen.findByLabelText('Mensaje');
    const save = screen.getByRole('button', { name: 'Guardar' });
    // 155 as written, 161 with "Maria Gonzalez" in place of {nombre}.
    fireEvent.change(message, {
      target: { value: `{nombre}${'x'.repeat(147)}` },
    });

    expect(
      await screen.findByText(/no puede pasar de 160 caracteres/)
    ).toBeInTheDocument();
    expect(screen.getByText('Vista previa: 161/160')).toBeInTheDocument();
    expect(save).toBeDisabled();
  });

  it('keeps the draft when saving fails', async () => {
    fail('put', '/stages/due_minus_7/template', 424, 'No están disponibles.');
    renderAs(MANAGER);

    const message = await screen.findByLabelText('Mensaje');
    fireEvent.change(message, { target: { value: 'Nuevo texto' } });
    const save = screen.getByRole('button', { name: 'Guardar' });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    expect(
      await screen.findByText('No están disponibles.')
    ).toBeInTheDocument();
    expect(message).toHaveValue('Nuevo texto');
    expect(save).toBeEnabled();
  });

  it('sends a test of the chosen stage and says where it went', async () => {
    const bodies = answer('post', '/stages/due_day/test', {
      to: '+584120000000',
    });
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: /^Día del pago/ })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Probar este SMS' })
    );

    expect(
      await screen.findByText('Prueba enviada a +584120000000.')
    ).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
  });

  it('says the reminders are not available when Saba is down, keeping the session', async () => {
    fail(
      'get',
      '',
      424,
      'Los recordatorios de pago no están disponibles en este momento.'
    );
    renderAs(MANAGER);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'no están disponibles'
    );
    expect(
      screen.queryByRole('switch', { name: /^Servicio SMS/ })
    ).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

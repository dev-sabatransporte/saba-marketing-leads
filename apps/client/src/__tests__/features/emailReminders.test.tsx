import type { TPermission } from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import React from 'react';
import {
  emailRemindersFixture,
  emailRemindersUrl,
} from '@/__tests__/mocks/handlers/collectionReminders.mock';
import { sessionUserWith } from '@/__tests__/mocks/handlers/session.mock';
import CollectionsLayout from '@/app/(app)/collections/layout';
import EmailRemindersRoute from '@/app/(app)/collections/reminders/email/page';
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
  'collections:email_reminders',
];

function renderAs(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
  render(
    <CollectionsLayout>
      <EmailRemindersRoute />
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
    http[method](`${emailRemindersUrl}${path}`, async ({ request }) => {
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
    http[method](`${emailRemindersUrl}${path}`, () =>
      HttpResponse.json({ success: false, code: 'X', error }, { status: 424 })
    )
  );
}

// What both channels share (send time, drafts, switches) is in smsReminders.test.tsx.
describe('email reminders page', () => {
  beforeEach(() => replace.mockClear());

  it.each<[string, TPermission[]]>([
    [
      'collections:email_reminders',
      ['collections:access', 'collections:sms_reminders'],
    ],
    ['collections:access', ['marketing:access', 'collections:email_reminders']],
  ])('sends to Home without %s, and asks the API nothing', async (_, held) => {
    let asked = false;
    server.use(
      http.get(emailRemindersUrl, () => {
        asked = true;
        return HttpResponse.json({
          success: true,
          data: emailRemindersFixture(),
        });
      })
    );
    renderAs(held);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(
      screen.queryByRole('heading', { name: 'Recordatorios por email' })
    ).not.toBeInTheDocument();
    expect(asked).toBe(false);
  });

  it('shows the switch, the stages and the template as they are in Saba', async () => {
    renderAs(MANAGER);

    expect(
      await screen.findByRole('switch', { name: 'Servicio email activo' })
    ).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Activo' })).toBeChecked();
    expect(screen.getByLabelText('Hora (Caracas)')).toHaveValue('09:00');
    expect(screen.getByLabelText('Asunto')).toHaveValue(
      'Tu cuota vence en 7 días'
    );
    expect(screen.getByLabelText('Introducción')).toHaveValue(
      'Te recordamos tu cuota.'
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Día del pago 14:30 · OFF' })
    );
    expect(screen.getByLabelText('Asunto')).toHaveValue('Tu cuota vence hoy');
    expect(screen.getByLabelText('Introducción')).toHaveValue('');
    expect(replace).not.toHaveBeenCalled();
  });

  it('switches the channel off, which blocks the test', async () => {
    const bodies = answer('patch', '', { enabled: false });
    renderAs(MANAGER);

    const channel = await screen.findByRole('switch', {
      name: /^Servicio email/,
    });
    const test = screen.getByRole('button', { name: 'Probar este email' });
    expect(test).toBeEnabled();
    await userEvent.click(channel);

    await waitFor(() => expect(channel).not.toBeChecked());
    expect(bodies).toEqual([{ enabled: false }]);
    expect(test).toBeDisabled();
    expect(
      screen.getByText(/^El servicio email está apagado/)
    ).toBeInTheDocument();
  });

  it('switches a stage and changes its time in the email channel', async () => {
    const [stage] = emailRemindersFixture().stages;
    const bodies: unknown[] = [];
    server.use(
      http.patch(
        `${emailRemindersUrl}/stages/due_minus_7`,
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

  it('previews the draft once the typing stops, isolated from the panel', async () => {
    const drafts = answer('post', '/stages/due_minus_7/preview', {
      subject: 'Asunto armado',
      html: '<p>Correo armado</p>',
    });
    renderAs(MANAGER);

    const frame = await screen.findByTitle('Vista previa del correo');
    expect(frame).toHaveAttribute('srcdoc', '<p>Correo armado</p>');
    expect(frame).toHaveAttribute('sandbox', '');

    const subject = screen.getByLabelText('Asunto');
    fireEvent.change(subject, { target: { value: 'Nue' } });
    fireEvent.change(subject, { target: { value: 'Nuevo' } });

    await waitFor(() => expect(drafts).toHaveLength(2));
    expect(drafts).toEqual([
      { subject: 'Tu cuota vence en 7 días', intro: 'Te recordamos tu cuota.' },
      { subject: 'Nuevo', intro: 'Te recordamos tu cuota.' },
    ]);
  });

  it('can still save and test when the preview is not available', async () => {
    fail('post', '/stages/due_minus_7/preview', 'No están disponibles.');
    renderAs(MANAGER);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No están disponibles.'
    );
    expect(
      screen.queryByTitle('Vista previa del correo')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Probar este email' })
    ).toBeEnabled();
  });

  it('lists the emails sent by their address', async () => {
    renderAs(MANAGER);

    expect(await screen.findByText('Emails enviados (1)')).toBeInTheDocument();
    const row = screen.getByText('ana@example.com').closest('tr');
    if (!row) throw new Error('no row');
    expect(within(row).getByText('Ana Pérez')).toBeInTheDocument();
    expect(within(row).getByText('Enviado')).toBeInTheDocument();
    // The rebuilt text is the subject, which is not what the row shows.
    expect(screen.queryByText(/^Texto armado/)).not.toBeInTheDocument();
  });

  it('lists who gets the email of the chosen stage today', async () => {
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Por enviar' })
    );
    const row = (await screen.findByText('Luis Rojas')).closest('tr');
    expect(row).toHaveTextContent(
      /Vence en una semanaEvita recargos\.luis@example\.com#529\/12\/2026$/
    );
    expect(
      screen.getByText('Hoy 22/12/2026, a las 09:00 (Caracas) · 2 sin correo')
    ).toBeInTheDocument();
  });

  it('saves the subject and the intro', async () => {
    const bodies = answer('put', '/stages/due_minus_7/template', {
      slug: 'due_minus_7',
      subject: 'Nuevo asunto',
      intro: '',
    });
    renderAs(MANAGER);

    const subject = await screen.findByLabelText('Asunto');
    const save = screen.getByRole('button', { name: 'Guardar' });
    expect(save).toBeDisabled();
    fireEvent.change(subject, { target: { value: ' Nuevo asunto ' } });
    fireEvent.change(screen.getByLabelText('Introducción'), {
      target: { value: '' },
    });
    // The test sends what is saved, not the draft.
    expect(
      screen.getByRole('button', { name: 'Probar este email' })
    ).toBeDisabled();
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    expect(await screen.findByText('Plantilla guardada.')).toBeInTheDocument();
    expect(bodies).toEqual([{ subject: 'Nuevo asunto', intro: '' }]);
    expect(subject).toHaveValue('Nuevo asunto');
    expect(save).toBeDisabled();
  });

  it('does not save without a subject', async () => {
    renderAs(MANAGER);

    fireEvent.change(await screen.findByLabelText('Asunto'), {
      target: { value: '  ' },
    });

    expect(await screen.findByText('Escribe el asunto.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  });

  it('keeps the draft when saving fails', async () => {
    fail('put', '/stages/due_minus_7/template', 'No están disponibles.');
    renderAs(MANAGER);

    const subject = await screen.findByLabelText('Asunto');
    fireEvent.change(subject, { target: { value: 'Nuevo' } });
    const save = screen.getByRole('button', { name: 'Guardar' });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    expect(
      await screen.findByText('No están disponibles.')
    ).toBeInTheDocument();
    expect(subject).toHaveValue('Nuevo');
    expect(save).toBeEnabled();
  });

  it('sends a test of the chosen stage and says where it went', async () => {
    const bodies = answer('post', '/stages/due_day/test', {
      to: 'prueba@saba.test',
    });
    renderAs(MANAGER);

    await userEvent.click(
      await screen.findByRole('button', { name: /^Día del pago/ })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Probar este email' })
    );

    expect(
      await screen.findByText('Prueba enviada a prueba@saba.test.')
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

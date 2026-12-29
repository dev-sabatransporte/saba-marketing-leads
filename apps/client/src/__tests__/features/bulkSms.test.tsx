import type { TBulkSmsCampaign, TPermission } from '@repo/schemas';
import { HttpResponse, http } from 'msw';
import React from 'react';
import {
  bulkSmsCampaignFixture,
  bulkSmsPreviewFixture,
  bulkSmsRecipientsFixture,
  bulkSmsUrl,
} from '@/__tests__/mocks/handlers/bulkSms.mock';
import { sessionUserWith } from '@/__tests__/mocks/handlers/session.mock';
import BulkSmsRoute from '@/app/(app)/collections/bulk-sms/page';
import CollectionsLayout from '@/app/(app)/collections/layout';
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

const READER: TPermission[] = ['collections:access'];
const SENDER: TPermission[] = ['collections:access', 'collections:bulk_sms'];
/** Longer than the wait between two reads of the progress. */
const PROGRESS = { timeout: 4_500 };

function renderAs(permissions: TPermission[]): void {
  server.use(sessionUserWith(permissions));
  render(
    <CollectionsLayout>
      <BulkSmsRoute />
    </CollectionsLayout>
  );
}

/** Records the bodies of the sends, all answered with `answer`. */
function onStart(answer: () => Response | Promise<Response>): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${bulkSmsUrl}/campaigns`, async ({ request }) => {
      bodies.push(await request.json());
      return answer();
    })
  );
  return bodies;
}

function started(): Response {
  return HttpResponse.json(
    { success: true, data: { campaignId: 'campaign-2', total: 1240 } },
    { status: 202 }
  );
}

/** The campaigns, one answer per read; the last one repeats. */
function answerCampaigns(...reads: TBulkSmsCampaign[][]): void {
  server.use(
    http.get(`${bulkSmsUrl}/campaigns`, () => {
      const items = (reads.length > 1 ? reads.shift() : reads[0]) ?? [];
      return HttpResponse.json({
        success: true,
        data: { total: items.length, items },
      });
    })
  );
}

/** Writes the message and gets to the confirmation. */
async function writeAndSubmit(message: string): Promise<HTMLElement> {
  await screen.findByText('1.234');
  fireEvent.change(await screen.findByLabelText('Mensaje'), {
    target: { value: message },
  });
  const submit = screen.getByRole('button', { name: 'Enviar SMS masivo' });
  await waitFor(() => expect(submit).toBeEnabled());
  await userEvent.click(submit);
  return await screen.findByRole('dialog');
}

describe('bulk SMS page', () => {
  beforeEach(() => replace.mockClear());

  it('sends to Home without collections:access, and asks the API nothing', async () => {
    let asked = false;
    server.use(
      http.get(`${bulkSmsUrl}/*`, () => {
        asked = true;
        return HttpResponse.json({}, { status: 403 });
      })
    );
    renderAs(['marketing:access', 'collections:bulk_sms']);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
    expect(
      screen.queryByRole('heading', { name: 'SMS masivo' })
    ).not.toBeInTheDocument();
    expect(asked).toBe(false);
  });

  it('shows the audience and the campaigns, without a way to send, with collections:access', async () => {
    renderAs(READER);

    expect(await screen.findByText('1.234')).toBeInTheDocument();
    expect(screen.getByText('1.240')).toBeInTheDocument();
    const sample = screen.getByRole('list', {
      name: 'Muestra de destinatarios',
    });
    expect(within(sample).getByText('Ana Pérez')).toBeInTheDocument();
    expect(
      within(sample).getByText('Luis Paz').closest('li')
    ).toHaveTextContent('Sin teléfono');
    const row = (await screen.findByText('SABA: feliz navidad')).closest('tr');
    expect(row).toHaveTextContent(
      /^24\/12\/26.*Por María Gil120 de 120115 enviados · 2 fallidos · 3 omitidosCompletada/
    );
    expect(screen.queryByLabelText('Mensaje')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Enviar/ })
    ).not.toBeInTheDocument();
  });

  it('shows the text as it will go out, with its length and segments', async () => {
    renderAs(SENDER);

    const message = await screen.findByLabelText('Mensaje');
    expect(screen.getByText('0 segmentos SMS')).toBeInTheDocument();
    fireEvent.change(message, { target: { value: '¡Hola,  José! 🎉' } });

    expect(screen.getByTestId('bulk-sms-preview')).toHaveTextContent(
      /^Hola, Jose!$/
    );
    expect(screen.getByText('Vista previa: 11/160')).toBeInTheDocument();
    expect(screen.getByText('1 segmento SMS')).toBeInTheDocument();
  });

  it('does not send an empty text or one over 160 characters', async () => {
    renderAs(SENDER);

    const message = await screen.findByLabelText('Mensaje');
    const submit = screen.getByRole('button', { name: 'Enviar SMS masivo' });
    await screen.findByText('1.234');
    fireEvent.change(message, { target: { value: 'x'.repeat(161) } });
    expect(
      await screen.findByText('El mensaje no puede pasar de 160 caracteres.')
    ).toBeInTheDocument();
    expect(screen.getByText('2 segmentos SMS')).toBeInTheDocument();
    expect(submit).toBeDisabled();

    fireEvent.change(message, { target: { value: '🎉' } });
    expect(await screen.findByText('Escribe el mensaje.')).toBeInTheDocument();
    expect(submit).toBeDisabled();
  });

  it('sends only after confirming the number of recipients', async () => {
    const bodies = onStart(started);
    renderAs(SENDER);

    let dialog = await writeAndSubmit('¡Hola, José!');
    expect(dialog).toHaveTextContent('¿Enviar este SMS a 1.234 clientes?');
    expect(dialog).toHaveTextContent('6 clientes sin teléfono');
    expect(dialog).toHaveTextContent('Hola, Jose!');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' })
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bodies).toEqual([]);

    dialog = await writeAndSubmit('¡Hola, José!');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar a 1.234 clientes' })
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Envío iniciado.'
    );
    expect(bodies).toEqual([{ message: 'Hola, Jose!' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Mensaje')).toHaveValue('');
  });

  it('sends once, however many times it is confirmed', async () => {
    let answer = (_: Response): void => undefined;
    const held = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const bodies = onStart(() => held);
    renderAs(SENDER);

    const dialog = await writeAndSubmit('Hola');
    const confirm = within(dialog).getByRole('button', {
      name: 'Enviar a 1.234 clientes',
    });
    await userEvent.dblClick(confirm);
    expect(confirm).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    answer(started());

    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
  });

  it('follows a new campaign until it ends, without reloading', async () => {
    onStart(started);
    const running = bulkSmsCampaignFixture({
      id: 'campaign-2',
      message: 'Hola',
      status: 'running',
      sent: 25,
      failed: 0,
      skipped: 0,
    });
    answerCampaigns(
      [],
      [running],
      [{ ...running, status: 'completed', sent: 120 }]
    );
    renderAs(SENDER);
    expect(await screen.findByText('Sin campañas')).toBeInTheDocument();

    const dialog = await writeAndSubmit('Hola');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar a 1.234 clientes' })
    );

    expect(await screen.findByText('Enviando')).toBeInTheDocument();
    expect(screen.getByText('25 de 120')).toBeInTheDocument();
    expect(
      await screen.findByText('Completada', undefined, PROGRESS)
    ).toBeInTheDocument();
    expect(screen.getByText('120 de 120')).toBeInTheDocument();
  });

  it('warns before sending while another campaign is going out', async () => {
    answerCampaigns([bulkSmsCampaignFixture({ status: 'running' })]);
    renderAs(SENDER);
    await screen.findByText('Enviando');

    const dialog = await writeAndSubmit('Hola');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Ya hay otra campaña enviándose.'
    );
  });

  it('keeps the text and reads the campaigns again when the send is not confirmed', async () => {
    onStart(() =>
      HttpResponse.json(
        { success: false, code: 'X', error: 'Pudo haber empezado.' },
        { status: 424 }
      )
    );
    answerCampaigns(
      [],
      [bulkSmsCampaignFixture({ message: 'Sí había empezado' })]
    );
    renderAs(SENDER);

    const dialog = await writeAndSubmit('Hola');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar a 1.234 clientes' })
    );

    expect(await screen.findByText('Pudo haber empezado.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Mensaje')).toHaveValue('Hola');
    expect(await screen.findByText('Sí había empezado')).toBeInTheDocument();
  });

  it('says to check the campaigns when the connection drops during the send', async () => {
    onStart(() => HttpResponse.error());
    renderAs(SENDER);

    const dialog = await writeAndSubmit('Hola');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar a 1.234 clientes' })
    );

    expect(
      await screen.findByText(/^Revisa la lista de campañas antes de repetirlo/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('confirms the audience of now, not of when the page opened', async () => {
    renderAs(SENDER);
    await screen.findByText('1.234');
    server.use(
      http.get(`${bulkSmsUrl}/preview`, () =>
        HttpResponse.json({
          success: true,
          data: { ...bulkSmsPreviewFixture(), withPhone: 1300 },
        })
      )
    );

    const dialog = await writeAndSubmit('Hola');
    expect(
      await within(dialog).findByRole('button', {
        name: 'Enviar a 1.300 clientes',
      })
    ).toBeInTheDocument();
  });

  it('opens the recipients of a campaign, filters and searches them', async () => {
    const asked: string[] = [];
    server.use(
      http.get(
        `${bulkSmsUrl}/campaigns/:campaignId/recipients`,
        ({ request, params }) => {
          const { search, searchParams } = new URL(request.url);
          asked.push(`${params.campaignId}${search}`);
          const filtered = searchParams.has('status');
          return HttpResponse.json({
            success: true,
            data: {
              campaign: bulkSmsCampaignFixture(),
              total: filtered ? 0 : 41,
              items: filtered ? [] : bulkSmsRecipientsFixture(),
            },
          });
        }
      )
    );
    renderAs(READER);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Ver destinatarios' })
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(
      (await dialog.findByText('Leo Mar')).closest('tr')
    ).toHaveTextContent(/Fallidonúmero inválido$/);
    expect(dialog.getByText('Iris Luz').closest('tr')).toHaveTextContent(
      /—24\/12\/26.*OmitidoSin teléfono$/
    );

    await userEvent.click(
      dialog.getByRole('button', { name: 'Página siguiente' })
    );
    await dialog.findByText('Mostrando 21–40 de 41 destinatarios');
    fireEvent.change(dialog.getByLabelText('Buscar'), {
      target: { value: ' leo ' },
    });
    await userEvent.selectOptions(dialog.getByLabelText('Estado'), 'Omitido');
    await userEvent.click(dialog.getByRole('button', { name: 'Filtrar' }));

    expect(
      await dialog.findByText('Ningún destinatario con esos filtros')
    ).toBeInTheDocument();
    expect(asked).toEqual([
      'campaign-1?page=1',
      'campaign-1?page=2',
      'campaign-1?page=1&status=skipped&search=leo',
    ]);

    await userEvent.click(
      dialog.getByRole('button', { name: 'Limpiar filtros' })
    );
    expect(await dialog.findByText('Leo Mar')).toBeInTheDocument();
  });

  it('updates the recipients while their campaign is being sent', async () => {
    let reads = 0;
    server.use(
      http.get(`${bulkSmsUrl}/campaigns/:campaignId/recipients`, () => {
        reads += 1;
        const done = reads > 1;
        return HttpResponse.json({
          success: true,
          data: {
            campaign: bulkSmsCampaignFixture({
              status: done ? 'completed' : 'running',
            }),
            total: done ? 3 : 1,
            items: bulkSmsRecipientsFixture().slice(0, done ? 3 : 1),
          },
        });
      })
    );
    renderAs(READER);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Ver destinatarios' })
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByText('Eva Sol')).toBeInTheDocument();
    expect(dialog.queryByText('Iris Luz')).not.toBeInTheDocument();
    expect(
      await dialog.findByText('Iris Luz', undefined, PROGRESS)
    ).toBeInTheDocument();
  });

  it('does not let send when Saba cannot tell the audience', async () => {
    server.use(
      http.get(`${bulkSmsUrl}/preview`, () =>
        HttpResponse.json(
          { success: false, code: 'X', error: 'No están disponibles.' },
          { status: 424 }
        )
      )
    );
    renderAs(SENDER);

    fireEvent.change(await screen.findByLabelText('Mensaje'), {
      target: { value: 'Hola' },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No están disponibles.'
    );
    expect(screen.getAllByText('No disponible')).toHaveLength(3);
    expect(
      screen.getByRole('button', { name: 'Enviar SMS masivo' })
    ).toBeDisabled();
    expect(await screen.findByText('SABA: feliz navidad')).toBeInTheDocument();
  });
});

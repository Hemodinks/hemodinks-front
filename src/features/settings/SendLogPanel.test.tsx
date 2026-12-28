import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/registroEnvioService';
import type { RegistroEnvioItem } from '../../services/registroEnvioService';
import { SendLogPanel, remetenteLabel } from './SendLogPanel';

vi.mock('../../services/registroEnvioService', () => ({ getRegistrosEnvio: vi.fn(), reenviarRegistroEnvio: vi.fn() }));

// O nome do destinatário é um link para o cadastro: o painel precisa do roteador.
const renderPanel = (ui: ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const empty = { items: [], page: 1, pageSize: 20, totalItems: 0, totalPages: 1 };

const row = (overrides: Partial<RegistroEnvioItem>): RegistroEnvioItem => ({
  id: 1, canal: 'email', tipo: 'primeiro-acesso', status: 'enviado', remetenteUsuarioId: 3, remetenteNome: 'Dra. Ana',
  destinatarioUsuarioId: 9, destinatarioNome: 'Carlos Souza', destinatarioEmail: 'carlos@example.com',
  criadoEmUtc: '2026-12-28T13:05:00', enviadoEmUtc: '2026-12-28T13:05:02', ...overrides,
});

beforeEach(() => vi.resetAllMocks());
afterEach(() => cleanup());

describe('log de envios de e-mail e notificações', () => {
  it('lista remetente, destinatário com e-mail, tipo e situação', async () => {
    vi.mocked(services.getRegistrosEnvio).mockResolvedValue({ items: [
      row({}),
      row({ id: 2, canal: 'push', tipo: 'aviso-agenda', status: 'falha', destinatarioEmail: null, destinatarioNome: 'Bruna' }),
      row({ id: 3, tipo: 'recuperacao-senha', status: 'enfileirado', remetenteUsuarioId: null, remetenteNome: null }),
    ], page: 1, pageSize: 20, totalItems: 3, totalPages: 1 });
    renderPanel(<SendLogPanel session={mockSession()} />);

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Convite de primeiro acesso')).toBeVisible();
    expect(within(table).getAllByText('carlos@example.com')).toHaveLength(2);
    expect(within(table).getByText('Push')).toBeVisible();
    expect(within(table).getByText('Falhou')).toBeVisible();
    expect(within(table).getByText('Na fila')).toBeVisible();
    expect(within(table).getByText('Sistema')).toBeVisible();
    expect(screen.getByText('3 envios')).toBeVisible();
  });

  it('filtra por canal e volta para a primeira página', async () => {
    vi.mocked(services.getRegistrosEnvio).mockResolvedValue({ items: [], page: 1, pageSize: 20, totalItems: 0, totalPages: 1 });
    renderPanel(<SendLogPanel session={mockSession()} />);
    expect(await screen.findByText('Nenhum envio registrado.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Canal'), { target: { value: 'notificacao' } });

    await waitFor(() => expect(services.getRegistrosEnvio).toHaveBeenLastCalledWith(mockSession().token,
      expect.objectContaining({ page: 1, pageSize: 20, canal: 'notificacao' })));
    expect(await screen.findByText('Nenhum envio registrado com estes filtros.')).toBeVisible();
  });

  it('mostra o erro da API sem quebrar a tela', async () => {
    vi.mocked(services.getRegistrosEnvio).mockRejectedValue(new Error('Falha ao carregar'));
    renderPanel(<SendLogPanel session={mockSession()} />);
    expect(await screen.findByRole('alert')).toBeVisible();
  });

  it('mostra motivo da falha, cancelado e link do WhatsApp gerado', async () => {
    vi.mocked(services.getRegistrosEnvio).mockResolvedValue({ items: [
      row({ status: 'falha', motivoFalha: 'provedor-indisponivel' }),
      row({ id: 2, tipo: 'evento-agenda', status: 'cancelado', motivoFalha: 'evento-indisponivel' }),
      row({ id: 3, canal: 'whatsapp', tipo: 'link-whatsapp', destinatarioUsuarioId: null, destinatarioEmail: null, destinatarioNome: 'Paciente Maria' }),
    ], page: 1, pageSize: 20, totalItems: 3, totalPages: 1 });
    renderPanel(<SendLogPanel session={mockSession()} />);

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Serviço de e-mail indisponível')).toBeVisible();
    expect(within(table).getByText('Cancelado')).toBeVisible();
    expect(within(table).getByText('Evento excluído ou indisponível')).toBeVisible();
    expect(within(table).getByText('Link gerado')).toBeVisible();
    expect(within(table).getByText('Link do WhatsApp gerado')).toBeVisible();
    expect(within(table).queryByRole('link', { name: 'Paciente Maria' })).not.toBeInTheDocument();
    expect(within(table).getAllByRole('link', { name: 'Carlos Souza' })[0]).toHaveAttribute('href', '/usuarios/9');
  });

  it('reenvia só o convite de primeiro acesso com falha e recarrega a lista', async () => {
    vi.mocked(services.getRegistrosEnvio).mockResolvedValue({ items: [
      row({ status: 'falha', motivoFalha: 'provedor-indisponivel' }),
      row({ id: 2, tipo: 'recuperacao-senha', status: 'falha' }),
      row({ id: 3 }),
    ], page: 1, pageSize: 20, totalItems: 3, totalPages: 1 });
    vi.mocked(services.reenviarRegistroEnvio).mockResolvedValue({ status: 'enviado', message: 'Convite de primeiro acesso reenviado.' });
    const onChanged = vi.fn();
    renderPanel(<SendLogPanel session={mockSession()} onChanged={onChanged} />);

    const buttons = await screen.findAllByRole('button', { name: /Reenviar convite/ });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);

    expect(await screen.findByText('Convite de primeiro acesso reenviado.')).toBeVisible();
    expect(services.reenviarRegistroEnvio).toHaveBeenCalledWith(mockSession().token, 1);
    expect(onChanged).toHaveBeenCalled();
    await waitFor(() => expect(services.getRegistrosEnvio).toHaveBeenCalledTimes(2));
  });

  it('ordena pelo cabeçalho e filtra pelo cartão do resumo', async () => {
    vi.mocked(services.getRegistrosEnvio).mockResolvedValue(empty);
    const summary = { dias: 7, enviados: 5, enfileirados: 0, falhas: 2, cancelados: 1, falhasUltimas24h: 1 };
    renderPanel(<SendLogPanel session={mockSession()} summary={summary} />);
    await screen.findByText('Nenhum envio registrado.');

    fireEvent.click(screen.getByRole('button', { name: 'Destinatário' }));
    await waitFor(() => expect(services.getRegistrosEnvio).toHaveBeenLastCalledWith(mockSession().token,
      expect.objectContaining({ ordem: '-destinatario' })));
    fireEvent.click(screen.getByRole('button', { name: 'Destinatário' }));
    await waitFor(() => expect(services.getRegistrosEnvio).toHaveBeenLastCalledWith(mockSession().token,
      expect.objectContaining({ ordem: 'destinatario' })));

    const falhas = screen.getByRole('button', { name: /2\s*Falharam/ });
    fireEvent.click(falhas);
    expect(falhas).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(services.getRegistrosEnvio).toHaveBeenLastCalledWith(mockSession().token,
      expect.objectContaining({ status: 'falha', page: 1 })));
  });

  it('remetente sem usuário aparece como Sistema', () => {
    expect(remetenteLabel(row({ remetenteUsuarioId: null, remetenteNome: null }))).toBe('Sistema');
    expect(remetenteLabel(row({ remetenteNome: null }))).toBe('Usuário #3');
  });
});

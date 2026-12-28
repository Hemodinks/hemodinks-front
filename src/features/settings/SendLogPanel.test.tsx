import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/registroEnvioService';
import type { RegistroEnvioItem } from '../../services/registroEnvioService';
import { SendLogPanel, remetenteLabel } from './SendLogPanel';

vi.mock('../../services/registroEnvioService', () => ({ getRegistrosEnvio: vi.fn() }));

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
    render(<SendLogPanel session={mockSession()} />);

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
    render(<SendLogPanel session={mockSession()} />);
    expect(await screen.findByText('Nenhum envio registrado.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Canal'), { target: { value: 'notificacao' } });

    await waitFor(() => expect(services.getRegistrosEnvio).toHaveBeenLastCalledWith(mockSession().token,
      expect.objectContaining({ page: 1, pageSize: 20, canal: 'notificacao' })));
    expect(await screen.findByText('Nenhum envio registrado com estes filtros.')).toBeVisible();
  });

  it('mostra o erro da API sem quebrar a tela', async () => {
    vi.mocked(services.getRegistrosEnvio).mockRejectedValue(new Error('Falha ao carregar'));
    render(<SendLogPanel session={mockSession()} />);
    expect(await screen.findByRole('alert')).toBeVisible();
  });

  it('remetente sem usuário aparece como Sistema', () => {
    expect(remetenteLabel(row({ remetenteUsuarioId: null, remetenteNome: null }))).toBe('Sistema');
    expect(remetenteLabel(row({ remetenteNome: null }))).toBe('Usuário #3');
  });
});

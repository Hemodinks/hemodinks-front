import { afterEach, describe, expect, it, vi } from 'vitest';
import * as services from '../../services';
import type { RegistroEnvioItem } from '../../services';
import { SEND_LOG_EXPORT_HEADERS, SendLogExportError, buildSendLogExportRows, fetchSendLogForExport } from './sendLogExporter';

const row = (overrides: Partial<RegistroEnvioItem>): RegistroEnvioItem => ({
  id: 1, canal: 'email', tipo: 'primeiro-acesso', status: 'falha', remetenteUsuarioId: null, remetenteNome: null,
  destinatarioUsuarioId: 9, destinatarioNome: 'Carlos Souza', destinatarioEmail: 'carlos@example.com',
  criadoEmUtc: '2026-12-28T13:05:00Z', enviadoEmUtc: null, motivoFalha: 'provedor-indisponivel', ...overrides,
});

afterEach(() => vi.restoreAllMocks());

describe('exportação do log de envios', () => {
  it('monta as linhas com textos legíveis e a data no fuso escolhido', () => {
    const [line] = buildSendLogExportRows([row({})], { timeZone: 'America/Manaus' });
    expect(Object.keys(line)).toEqual([...SEND_LOG_EXPORT_HEADERS]);
    expect(line).toEqual(expect.objectContaining({
      'Data e hora': '28/12/2026, 09:05', Canal: 'E-mail', Tipo: 'Convite de primeiro acesso', Remetente: 'Sistema',
      Destinatário: 'Carlos Souza', 'E-mail': 'carlos@example.com', Situação: 'Falhou',
      Motivo: 'Serviço de e-mail indisponível', 'Enviado em': '—',
    }));
  });

  it('busca todas as páginas sem repetir e recusa consulta grande demais', async () => {
    const spy = vi.spyOn(services, 'getRegistrosEnvio')
      .mockResolvedValueOnce({ items: [row({ id: 1 }), row({ id: 2 })], page: 1, pageSize: 100, totalItems: 3, totalPages: 2 })
      .mockResolvedValueOnce({ items: [row({ id: 2 }), row({ id: 3 })], page: 2, pageSize: 100, totalItems: 3, totalPages: 2 });

    const items = await fetchSendLogForExport('jwt', { status: 'falha', ordem: 'destinatario' });

    expect(items?.map(item => item.id)).toEqual([1, 2, 3]);
    expect(spy).toHaveBeenLastCalledWith('jwt', expect.objectContaining({ status: 'falha', ordem: 'destinatario', page: 2, pageSize: 100 }));

    spy.mockResolvedValueOnce({ items: [], page: 1, pageSize: 100, totalItems: 6000, totalPages: 60 });
    await expect(fetchSendLogForExport('jwt', {})).rejects.toBeInstanceOf(SendLogExportError);
  });
});

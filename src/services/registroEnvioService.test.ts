import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { getRegistrosEnvio, getResumoRegistrosEnvio, reenviarRegistroEnvio } from './registroEnvioService';

const response = <T,>(data: T): AxiosResponse<T> => ({ data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });
const page = { items: [], page: 1, pageSize: 20, totalItems: 0, totalPages: 0 };

afterEach(() => vi.restoreAllMocks());

// Log de envios (Opções → Envios de e-mail e notificações).
it('consulta o log de envios com página padrão e sem filtros vazios', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(response(page));

  await expect(getRegistrosEnvio('jwt-token', { canal: ' ', busca: '' })).resolves.toEqual(page);

  const config = requestSpy.mock.calls[0][0];
  expect(config).toEqual(expect.objectContaining({ url: '/api/registros-envio', method: 'GET' }));
  expect(Object.fromEntries(new URLSearchParams(config.params as URLSearchParams))).toEqual({ page: '1', pageSize: '20' });
});

it('envia os filtros preenchidos, sem espaços nas pontas', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(response(page));

  await getRegistrosEnvio('jwt-token', {
    page: 3, pageSize: 50, canal: 'email', tipo: 'suporte', status: 'falha', busca: ' maria ',
    periodoInicio: '2026-12-01', periodoFim: '2026-12-28',
  });

  expect(Object.fromEntries(new URLSearchParams(requestSpy.mock.calls[0][0].params as URLSearchParams))).toEqual({
    page: '3', pageSize: '50', canal: 'email', tipo: 'suporte', status: 'falha', busca: 'maria',
    periodoInicio: '2026-12-01', periodoFim: '2026-12-28',
  });
});

it('envia a ordem escolhida e omite a padrão', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue(response(page));

  await getRegistrosEnvio('jwt-token', { ordem: '-data' });
  await getRegistrosEnvio('jwt-token', { ordem: 'destinatario' });

  expect(new URLSearchParams(requestSpy.mock.calls[0][0].params as URLSearchParams).has('ordem')).toBe(false);
  expect(new URLSearchParams(requestSpy.mock.calls[1][0].params as URLSearchParams).get('ordem')).toBe('destinatario');
});

it('consulta o resumo e reenvia pelo id', async () => {
  const resumo = { dias: 7, enviados: 3, enfileirados: 0, falhas: 1, cancelados: 0, falhasUltimas24h: 1 };
  const requestSpy = vi.spyOn(apiClient, 'request')
    .mockResolvedValueOnce(response(resumo))
    .mockResolvedValueOnce(response({ status: 'enviado', message: 'ok' }));

  await expect(getResumoRegistrosEnvio('jwt-token')).resolves.toEqual(resumo);
  await expect(reenviarRegistroEnvio('jwt-token', 42)).resolves.toEqual({ status: 'enviado', message: 'ok' });

  expect(requestSpy.mock.calls[0][0]).toEqual(expect.objectContaining({ url: '/api/registros-envio/resumo', method: 'GET', params: { dias: 7 } }));
  expect(requestSpy.mock.calls[1][0]).toEqual(expect.objectContaining({ url: '/api/registros-envio/42/reenviar', method: 'POST' }));
});

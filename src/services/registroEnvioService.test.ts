import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { getRegistrosEnvio } from './registroEnvioService';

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

import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { getAReceber } from './billingService';

const response = <T,>(data: T): AxiosResponse<T> => ({ data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });

afterEach(() => vi.restoreAllMocks());

// #516: a receber no recorte do faturamento.
it('consulta os valores a receber', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(response({ convenios: [] }));

  await expect(getAReceber('jwt-token')).resolves.toEqual({ convenios: [] });

  expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/faturamentos-medicos/a-receber', method: 'GET' }));
});

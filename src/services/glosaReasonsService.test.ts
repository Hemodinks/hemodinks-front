import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { getMotivosGlosa } from './billingService';

const response = <T,>(data: T): AxiosResponse<T> => ({ data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });

afterEach(() => vi.restoreAllMocks());

// #517: motivos de glosa da clínica.
it('consulta os motivos de glosa', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(response([{ id: 1, descricao: 'Outro' }]));

  await expect(getMotivosGlosa('jwt-token')).resolves.toEqual([{ id: 1, descricao: 'Outro' }]);

  expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/motivos-glosa/', method: 'GET' }));
});

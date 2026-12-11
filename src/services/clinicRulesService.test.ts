import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { getPendenciasCirurgiaConfiguracao, updatePendenciasCirurgiaConfiguracao } from './auditService';
import { updateConvenioPrazoRecursoGlosa } from './conveniosService';

const response = <T,>(data: T): AxiosResponse<T> => ({ data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });

afterEach(() => vi.restoreAllMocks());

// #515 e #519: regras da clínica alteradas pelo administrador.
it('consulta e grava as regras de pendências antes da cirurgia', async () => {
  const regras = { dias: 10, exigirOpme: true, exigirDocumento: false };
  const requestSpy = vi.spyOn(apiClient, 'request')
    .mockResolvedValueOnce(response({ dias: 7, exigirOpme: false, exigirDocumento: false }))
    .mockResolvedValueOnce(response(regras));

  await expect(getPendenciasCirurgiaConfiguracao('jwt-token')).resolves.toEqual({ dias: 7, exigirOpme: false, exigirDocumento: false });
  await expect(updatePendenciasCirurgiaConfiguracao('jwt-token', regras)).resolves.toEqual(regras);

  expect(requestSpy).toHaveBeenNthCalledWith(1, expect.objectContaining({ url: '/api/pendencias-cirurgia/configuracao', method: 'GET' }));
  expect(requestSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({ url: '/api/pendencias-cirurgia/configuracao', method: 'PUT', data: regras }));
});

it('grava os dias de recurso de glosa do convênio', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request')
    .mockResolvedValueOnce(response({ idConvenio: 7, descricaoConvenio: 'Particular', prazoRecursoGlosaDias: 30 }));

  await updateConvenioPrazoRecursoGlosa('jwt-token', 7, 30);

  expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({
    url: '/api/convenios/7/prazo-recurso-glosa', method: 'PUT', data: { prazoRecursoGlosaDias: 30 },
  }));
});

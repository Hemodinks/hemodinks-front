import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { deleteConvenioPreco, getConvenioPrecos, getPagoXCombinado, saveConvenioPreco, updateConvenioPercentual, updateModeloValorCombinado } from './agreedValueService';
import { apiClient } from './api';

const response: AxiosResponse = { data: {}, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } };
const request = () => vi.mocked(apiClient.request);

beforeEach(() => { vi.spyOn(apiClient, 'request').mockResolvedValue(response); });
afterEach(() => vi.restoreAllMocks());

it('consulta sem enviar filtros vazios, para valer o padrão da clínica', async () => {
  await getPagoXCombinado('t', { modelo: '' });
  await getPagoXCombinado('t', { modelo: 'soma-integral' });
  expect(request().mock.calls[0][0]).toMatchObject({ url: '/api/faturamentos-medicos/pago-x-combinado', method: 'GET', params: {} });
  expect(request().mock.calls[0][0].params).not.toHaveProperty('modelo');
  expect(request().mock.calls[1][0].params).toMatchObject({ modelo: 'soma-integral' });
});

it('salva modelo e percentual, com nulo para voltar ao padrão', async () => {
  await updateModeloValorCombinado('t', 'soma-integral');
  await updateConvenioPercentual('t', 7, null);
  expect(request().mock.calls[0][0]).toMatchObject({ url: '/api/faturamentos-medicos/pago-x-combinado/configuracao', method: 'PUT', data: { modelo: 'soma-integral' } });
  expect(request().mock.calls[1][0]).toMatchObject({ url: '/api/faturamentos-medicos/pago-x-combinado/convenios/7/percentual', method: 'PUT', data: { percentualDemais: null } });
});

it('cria, altera, lista e exclui preços negociados', async () => {
  const price = { convenioId: 7, cbhpmCodigo: '31401015', valorNegociado: 100, percentualPrincipal: 100, percentualAuxiliar1: 0, percentualAuxiliar2: 0, vigenciaInicio: '2026-01-01T00:00:00', vigenciaFinal: null, ativo: true };
  await saveConvenioPreco('t', price);
  await saveConvenioPreco('t', { ...price, id: 3 });
  await getConvenioPrecos('t', 7);
  await deleteConvenioPreco('t', 3);
  expect(request().mock.calls.map(([call]) => `${call.method} ${call.url}`)).toEqual([
    'POST /api/convenios-procedimentos-precos/', 'PUT /api/convenios-procedimentos-precos/3',
    'GET /api/convenios-procedimentos-precos/', 'DELETE /api/convenios-procedimentos-precos/3',
  ]);
  expect(request().mock.calls[2][0].params).toMatchObject({ convenioId: 7 });
});

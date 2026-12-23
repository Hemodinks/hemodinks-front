import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { confirmConciliacao, previewConciliacao, type Conciliacao } from './billingService';

const response = <T,>(data: T): AxiosResponse<T> => ({ data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });
const resultado: Conciliacao = {
  formato: 'CSV', confirmada: false, aplicados: 0,
  resumo: { itens: 1, aBaixar: 1, jaConciliados: 0, semCorrespondencia: 0, pendentes: 0, valorPago: 800, valorGlosa: 200 },
  itens: [],
};

afterEach(() => vi.restoreAllMocks());

// #518: prévia e confirmação enviam o mesmo arquivo em multipart, no campo "arquivo".
it('envia o demonstrativo para a prévia e para a confirmação', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request')
    .mockResolvedValueOnce(response(resultado))
    .mockResolvedValueOnce(response({ ...resultado, confirmada: true, aplicados: 1 }));
  const file = new File(['guia;valor_pago\n1;10'], 'demonstrativo.csv', { type: 'text/csv' });

  await expect(previewConciliacao('jwt', file)).resolves.toEqual(resultado);
  await expect(confirmConciliacao('jwt', file)).resolves.toMatchObject({ confirmada: true, aplicados: 1 });

  expect(requestSpy).toHaveBeenNthCalledWith(1, expect.objectContaining({ url: '/api/faturamentos-medicos/conciliacao/previa', method: 'POST' }));
  expect(requestSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({ url: '/api/faturamentos-medicos/conciliacao/confirmar', method: 'POST' }));
  const body = requestSpy.mock.calls[0][0].data as FormData;
  expect(body.get('arquivo')).toBe(file);
});

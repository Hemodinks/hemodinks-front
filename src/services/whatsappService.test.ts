import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { getMensagensWhatsapp, registrarWhatsappPaciente, updateMensagensWhatsapp } from './whatsappService';

const response = <T,>(data: T, status = 200): AxiosResponse<T> => ({ data, status, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });
const mensagens = { preOperatorio: 'Pré {primeiroNome}', posOperatorio: 'Pós', lembreteConsulta: 'Lembrete {data}' };

afterEach(() => vi.restoreAllMocks());

// #417: modelos do WhatsApp e registro do link na trilha.
it('consulta e salva os três modelos e registra o link sem enviar texto', async () => {
  const requestSpy = vi.spyOn(apiClient, 'request')
    .mockResolvedValueOnce(response(mensagens))
    .mockResolvedValueOnce(response(mensagens))
    .mockResolvedValueOnce(response(undefined, 204));

  await expect(getMensagensWhatsapp('jwt')).resolves.toEqual(mensagens);
  await expect(updateMensagensWhatsapp('jwt', mensagens)).resolves.toEqual(mensagens);
  await registrarWhatsappPaciente('jwt', 42);

  expect(requestSpy).toHaveBeenNthCalledWith(1, expect.objectContaining({ url: '/api/mensagens-whatsapp', method: 'GET' }));
  expect(requestSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({ url: '/api/mensagens-whatsapp', method: 'PUT', data: mensagens }));
  expect(requestSpy).toHaveBeenNthCalledWith(3, expect.objectContaining({ url: '/api/pacientes/42/whatsapp', method: 'POST' }));
  expect(requestSpy.mock.calls[2][0].data).toBeUndefined();
});

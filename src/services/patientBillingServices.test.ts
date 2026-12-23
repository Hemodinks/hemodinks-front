import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getValorCombinadoConfiguracao } from './agreedValueService';
import { apiClient } from './api';
import { getCartaRecursoGlosa, marcarEnvioRecursoGlosa, registrarCartaRecursoGlosa, updateJustificativaRecurso } from './appealLetterService';
import { getExtratoMedico } from './doctorStatementService';
import { confirmImportacaoPacientes, declinarCirurgia, desfazerDeclinioCirurgia, previewImportacaoPacientes } from './patientsService';

const response: AxiosResponse = { data: {}, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } };
const calls = () => vi.mocked(apiClient.request).mock.calls.map(([call]) => call);

beforeEach(() => { vi.spyOn(apiClient, 'request').mockResolvedValue(response); });
afterEach(() => vi.restoreAllMocks());

it('carta de recurso: consulta, registra a geração e marca o envio com a data que a tela mostrava', async () => {
  await getCartaRecursoGlosa('t', 10);
  await registrarCartaRecursoGlosa('t', 10);
  await marcarEnvioRecursoGlosa('t', 10, '2026-12-15', null);
  await updateJustificativaRecurso('t', 4, 'Texto da clínica');

  expect(calls().map((call) => `${call.method} ${call.url}`)).toEqual([
    'GET /api/pacientes/10/carta-recurso-glosa', 'POST /api/pacientes/10/carta-recurso-glosa',
    'PUT /api/pacientes/10/recurso-glosa/envio', 'PUT /api/motivos-glosa/4/justificativa-recurso',
  ]);
  expect(calls()[1].data).toBeUndefined();
  expect(calls()[2].data).toEqual({ dataEnvio: '2026-12-15', dataEnvioAtual: null });
  expect(calls()[3].data).toEqual({ justificativaRecurso: 'Texto da clínica' });
});

it('extrato do médico: só envia o médico quando informado', async () => {
  await getExtratoMedico('t', { ano: 2026, mes: 12 });
  await getExtratoMedico('t', { ano: 2026, mes: 12, medicoUserId: 3 });

  expect(calls()[0]).toMatchObject({ url: '/api/faturamentos-medicos/extrato-medico', method: 'GET' });
  expect(calls()[0].params).toEqual({ ano: 2026, mes: 12 });
  expect(calls()[1].params).toEqual({ ano: 2026, mes: 12, medicoUserId: 3 });
});

it('importação de pacientes: a prévia e a confirmação enviam o mesmo arquivo', async () => {
  const file = new File(['nome'], 'pacientes.csv', { type: 'text/csv' });
  await previewImportacaoPacientes('t', file);
  await confirmImportacaoPacientes('t', file);

  expect(calls().map((call) => call.url)).toEqual(['/api/pacientes/importacao/previa', '/api/pacientes/importacao/confirmar']);
  for (const call of calls()) expect((call.data as FormData).get('arquivo')).toMatchObject({ name: 'pacientes.csv' });
});

it('lê a configuração do valor combinado', async () => {
  await getValorCombinadoConfiguracao('t');
  expect(calls()[0]).toMatchObject({ url: '/api/faturamentos-medicos/pago-x-combinado/configuracao', method: 'GET' });
});

it('declínio da cirurgia: envia só o motivo e desfaz pela mesma rota', async () => {
  await declinarCirurgia(10, 't', 'SemAutorizacaoConvenio');
  await desfazerDeclinioCirurgia(10, 't');

  expect(calls().map((call) => `${call.method} ${call.url}`)).toEqual(['POST /api/pacientes/10/declinio', 'DELETE /api/pacientes/10/declinio']);
  expect(calls()[0].data).toEqual({ motivo: 'SemAutorizacaoConvenio' });
});

it('declínio com "Outro" envia a descrição; com motivo do catálogo, não envia', async () => {
  await declinarCirurgia(10, 't', 'Outro', 'Mudou de cidade');
  await declinarCirurgia(10, 't', 'Obito', 'ignorado');
  expect(calls()[0].data).toEqual({ motivo: 'Outro', descricao: 'Mudou de cidade' });
  expect(calls()[1].data).toEqual({ motivo: 'Obito' });
});

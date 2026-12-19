import { advanceSessionEpoch } from './sessionEpoch';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  authenticate,
  changePassword,
  createPaciente,
  createUser,
  deletePaciente,
  deletePacienteArquivo,
  reativarPaciente,
  downloadPacienteArquivo,
  deleteUser,
  deleteUserArquivo,
  downloadUserArquivo,
  getAllCbhpmGeral,
  getBrazilPublicHolidays,
  getConvenios,
  getCurrentLicenca,
  getDashboardNotifications,
  getHospitais,
  getOpmeFornecedores,
  getPacienteObservacoes,
  getSystemSettings,
  getSystemSettingsCompanyPhoto,
  getUser,
  getUserProfilePhoto,
  getPacientes,
  getUsers,
  resetPassword,
  updatePaciente,
  updateSystemSettings,
  updateUser,
  uploadPacienteArquivo,
  uploadUserArquivo,
} from './index';
import { AUTH_EXPIRED_EVENT, ApiError, apiClient, publicApiClient, get, post, put, del, registerSessionTokenResolver } from './api';
import { resolveLoginClinics } from './authService';
import {
  extractClinicaContextFromToken,
  resolveClinicaSlugFromHostname,
} from './clinicaContext';

function axiosResponse<T>(data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 204 ? 'No Content' : 'OK',
    headers: {},
    config: { headers: {} } as AxiosResponse<T>['config'],
  };
}

function apiError(status: number, data?: unknown) {
  return new AxiosError(
    'Request failed',
    undefined,
    undefined,
    undefined,
    axiosResponse(data, status),
  );
}

describe('services api client', () => {
  it('gives login context a bounded startup wait and forwards cancellation', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse({ clinicas: [] }));
    const controller = new AbortController();
    await resolveLoginClinics('user@example.com', 'test-password', controller.signal);
    expect(requestSpy).toHaveBeenCalledOnce();
    expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({
      url: '/api/users/login-context', timeout: 120_000, signal: controller.signal,
    }));
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function createJwtToken(payload: Record<string, unknown>) {
    const encodedHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const encodedPayload = btoa(JSON.stringify(payload));
    return `${encodedHeader}.${encodedPayload}.signature`;
  }

  it('autentica enviando email e senha para a rota correta', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse({
      id: 1,
      nome: 'George',
      email: 'gmarcone@gmail.com',
      token: 'jwt-token',
      precisaTrocarSenha: false,
      perfilId: 1,
      perfilNome: 'Administrador',
    }));

    const result = await authenticate('gmarcone@gmail.com', 'test-password');

    expect(result.token).toBe('jwt-token');
    expect(requestSpy).toHaveBeenCalledWith({
      timeout: 60_000,
      url: '/api/users/authenticate',
      withCredentials: true,
      method: 'POST',
      data: { email: 'gmarcone@gmail.com', senha: 'test-password' },
      headers: { 'X-Session-Refresh': '1', 'Content-Type': 'application/json' },
    });
  });

  it('envia o slug da clinica em autenticacao publica quando configurado no front', async () => {
    vi.stubEnv('VITE_CLINICA_SLUG', 'clinica-alfa');
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse({
      id: 1,
      nome: 'George',
      email: 'gmarcone@gmail.com',
      token: 'jwt-token',
      precisaTrocarSenha: false,
      perfilId: 1,
      perfilNome: 'Administrador',
    }));

    await authenticate('gmarcone@gmail.com', 'test-password');

    expect(requestSpy).toHaveBeenCalledWith({
      timeout: 60_000,
      url: '/api/users/authenticate',
      withCredentials: true,
      method: 'POST',
      data: { email: 'gmarcone@gmail.com', senha: 'test-password' },
      headers: {
        'X-Session-Refresh': '1', 'Content-Type': 'application/json',
        'X-Clinica-Slug': 'clinica-alfa',
      },
    });
  });

  it('inclui o token bearer ao buscar usuarios', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse([]));

    const token = createJwtToken({ clinicaId: '7', clinicaSlug: 'clinica-beta' });

    await getUsers(token);

    expect(requestSpy).toHaveBeenCalledWith({
      url: '/api/users/',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Clinica-Id': '7',
        'X-Clinica-Slug': 'clinica-beta',
      },
    });
  });

  it('busca a foto de perfil do usuario com token bearer', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(
      axiosResponse(new Blob(['avatar'], { type: 'image/png' })),
    );

    const result = await getUserProfilePhoto(1, 'jwt-token');

    expect(result.size).toBe(6);
    expect(result.type).toBe('image/png');
    await expect(result.text()).resolves.toBe('avatar');
    expect(requestSpy).toHaveBeenCalledWith({
      url: '/api/users/1/foto-perfil',
      method: 'GET',
      responseType: 'blob',
      headers: {
        Authorization: 'Bearer jwt-token',
      },
    });
  });

  it('busca a foto da empresa sem exigir token bearer', async () => {
    vi.stubEnv('VITE_CLINICA_ID', '12');
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(
      axiosResponse(new Blob(['brand'], { type: 'image/png' })),
    );

    const result = await getSystemSettingsCompanyPhoto();

    expect(result.size).toBe(5);
    expect(result.type).toBe('image/png');
    await expect(result.text()).resolves.toBe('brand');
    expect(requestSpy).toHaveBeenCalledWith({
      url: '/api/configuracoes-sistema/current/foto-empresa',
      method: 'GET',
      responseType: 'blob',
      headers: {
        'X-Clinica-Id': '12',
      },
    });
  });

  it('busca notificacoes do dashboard com token bearer', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse([]));

    await getDashboardNotifications('jwt-token');

    expect(requestSpy).toHaveBeenCalledWith({
      url: '/api/dashboard/notifications',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
  });

  it('consulta a licenca atual com token bearer', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse({
      userId: 99,
      featuresEfetivas: ['Pacientes.Visualizar'],
    }));

    const result = await getCurrentLicenca('jwt-token');

    expect(result?.featuresEfetivas).toEqual(['Pacientes.Visualizar']);
    expect(requestSpy).toHaveBeenCalledWith({
      timeout: 60_000,
      url: '/api/licencas/current',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
  });

  it('monta os payloads de CRUD de pacientes', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request');

    requestSpy
      .mockResolvedValueOnce(axiosResponse([]))
      .mockResolvedValueOnce(axiosResponse([{ id: 1, nome: 'Santa Clara - Mater Dei' }]))
      .mockResolvedValueOnce(axiosResponse([{ idConvenio: 7, descricaoConvenio: 'Particular' }]))
      .mockResolvedValueOnce(axiosResponse([{ idFornecedor: 1, fornecedor: 'Promedom' }]))
      .mockResolvedValueOnce(axiosResponse({ id: 10 }))
      .mockResolvedValueOnce(axiosResponse({ id: 10 }))
      .mockResolvedValueOnce(axiosResponse({ id: 1, nomeOriginal: 'laudo.pdf' }))
      .mockResolvedValueOnce(axiosResponse(undefined, 204))
      .mockResolvedValueOnce(axiosResponse(undefined, 204));

    const payload = {
      data: null,
      dataAtendimento: null,
      nomePaciente: 'Paciente Hemodinks',
      diagnostico: 'Doenca renal cronica',
      tratamentoMedico: 'Tratamento conservador',
      cpf: '52998224725',
      email: 'paciente@hemodinks.com',
      telefone: '+5581999999999',
      emailContato: '',
      fotoPerfil: null,
      dataNascimento: '1990-01-01',
      hospitalId: 1,
      hospital: 'Santa Clara - Mater Dei',
      medicoUserId: 1,
      medico: 'Dra. Ana',
      medicoAuxiliar1UserId: 2,
      medicoAuxiliar1: 'Dr. Bruno',
      medicoAuxiliar2UserId: null,
      medicoAuxiliar2: '',
      convenioId: 7,
      convenio: 'Particular',
      opmeFornecedorId: 1,
      opmeFornecedor: 'Promedom',
      cbhpmCodigo: '1.01.01.01-2',
      cbhpmPorte: '2B',
      procedimento: 'Consulta',
      procedimentos: [
        {
          cbhpmCodigo: '1.01.01.01-2',
          cbhpmPorte: '2B',
          procedimento: 'Consulta',
          valorReferencia: 120,
        },
      ],
      autorizacao: '',
      pagamento: 'Pix',
      repasseGlosa: '',
      statusPago: true,
      dataPagamento: '2026-06-20',
      dataGlosa: null,
      prazoRecursoGlosa: null,
      dataEnvioRecursoGlosa: null,
      motivoGlosaId: null,
      motivoGlosa: null,
      ativo: true,
    };

    await getPacientes('jwt-token');
    await getHospitais('jwt-token');
    await getConvenios('jwt-token');
    await getOpmeFornecedores('jwt-token');
    await createPaciente(payload, 'jwt-token');
    await updatePaciente(10, payload, 'jwt-token');
    await uploadPacienteArquivo(10, new File(['laudo'], 'laudo.pdf', { type: 'application/pdf' }), 'jwt-token');
    await expect(deletePacienteArquivo(10, 1, 'jwt-token')).resolves.toBeUndefined();
    await expect(deletePaciente(10, 'jwt-token', 'Paciente transferido')).resolves.toBeUndefined();

    expect(requestSpy).toHaveBeenNthCalledWith(1, {
      url: '/api/pacientes/',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(2, {
      url: '/api/hospitais/',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(3, {
      url: '/api/convenios/',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(4, {
      url: '/api/opme/',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(5, {
      url: '/api/pacientes/',
      method: 'POST',
      data: payload,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(6, {
      url: '/api/pacientes/10',
      method: 'PUT',
      data: payload,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(7, expect.objectContaining({
      url: '/api/pacientes/10/arquivos',
      method: 'POST',
      data: expect.any(FormData),
      headers: {
        Authorization: 'Bearer jwt-token',
      },
    }));
    expect(requestSpy).toHaveBeenNthCalledWith(8, {
      url: '/api/pacientes/10/arquivos/1',
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(9, {
      url: '/api/pacientes/10',
      method: 'DELETE',
      data: { motivo: 'Paciente transferido' },
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
  });

  it('monta filtros administrativos da lista de pacientes', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(
      axiosResponse({ items: [], page: 2, pageSize: 10, totalItems: 0, totalPages: 1 }),
    );

    await getPacientes('jwt-token', {
      page: 2,
      pageSize: 10,
      search: 'ana',
      medico: 'Dra. Ana',
      convenio: 'Particular',
      procedimento: 'Consulta',
    });

    const config = requestSpy.mock.calls[0]?.[0];
    expect(config?.url).toBe('/api/pacientes/');
    expect(config?.method).toBe('GET');
    expect(config?.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer jwt-token',
    });
    expect(config?.params?.toString()).toBe('page=2&pageSize=10&search=ana&medico=Dra.+Ana&convenio=Particular&procedimento=Consulta');
  });

  it('envia filtros múltiplos e intervalo da data do procedimento', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(
      axiosResponse({ items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 1 }),
    );

    await getPacientes('jwt-token', {
      medicoUserIds: '1,2',
      convenioIds: '7,8',
      dataInicio: '2026-06-01',
      dataFinal: '2026-06-30',
      dataSolicitacaoInicio: '2026-05-01',
      dataSolicitacaoFinal: '2026-05-31',
    });

    expect(requestSpy.mock.calls[0]?.[0].params?.toString()).toBe(
      'medicoUserIds=1%2C2&convenioIds=7%2C8&dataInicio=2026-06-01&dataFinal=2026-06-30&dataSolicitacaoInicio=2026-05-01&dataSolicitacaoFinal=2026-05-31',
    );
  });

  it('envia a situacao do cadastro so quando difere do padrao e reativa paciente', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request')
      .mockResolvedValueOnce(axiosResponse({ items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 1 }))
      .mockResolvedValueOnce(axiosResponse({ items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 1 }))
      .mockResolvedValueOnce(axiosResponse(undefined, 204));

    await getPacientes('jwt-token', { situacao: 'inativos' });
    await getPacientes('jwt-token', { situacao: 'ativos' });
    await expect(reativarPaciente(10, 'jwt-token', 'Retorno do paciente')).resolves.toBeUndefined();

    expect(requestSpy.mock.calls[0]?.[0].params?.toString()).toBe('situacao=inativos');
    expect(requestSpy.mock.calls[1]?.[0].params?.toString() ?? '').toBe('');
    expect(requestSpy.mock.calls[2]?.[0]).toMatchObject({ url: '/api/pacientes/10/reativacao', method: 'POST', data: { motivo: 'Retorno do paciente' } });
  });

  it('carrega todas as paginas da consulta CBHPM para cache local', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request');

    requestSpy
      .mockResolvedValueOnce(axiosResponse({
        items: [
          { id: 1, codigo: '10101012', procedimento: 'Consulta', porte: '2B' },
        ],
        page: 1,
        pageSize: 100,
        totalItems: 2,
        totalPages: 2,
      }))
      .mockResolvedValueOnce(axiosResponse({
        items: [
          { id: 2, codigo: '20101201', procedimento: 'Avaliacao clinica', porte: '2B' },
        ],
        page: 2,
        pageSize: 100,
        totalItems: 2,
        totalPages: 2,
      }));

    const result = await getAllCbhpmGeral('jwt-token');

    expect(result.map((item) => item.codigo)).toEqual(['10101012', '20101201']);
    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(requestSpy.mock.calls[0]?.[0]?.url).toBe('/api/cbhpm/');
    expect(requestSpy.mock.calls[0]?.[0]?.params?.toString()).toBe('page=1&pageSize=100');
    expect(requestSpy.mock.calls[1]?.[0]?.url).toBe('/api/cbhpm/');
    expect(requestSpy.mock.calls[1]?.[0]?.params?.toString()).toBe('page=2&pageSize=100');
  });

  it('monta os payloads de CRUD e troca de senha', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request');

    requestSpy
      .mockResolvedValueOnce(axiosResponse({ id: 1 }))
      .mockResolvedValueOnce(axiosResponse({ id: 1 }))
      .mockResolvedValueOnce(axiosResponse({ id: 1, precisaTrocarSenha: false, message: 'Senha alterada com sucesso' }))
      .mockResolvedValueOnce(axiosResponse({ id: 1, precisaTrocarSenha: true, message: 'Senha resetada para a senha padrao' }))
      .mockResolvedValueOnce(axiosResponse(undefined, 204));

    const payload = {
      nome: 'Ana Hemodinks',
      email: 'ana@hemodinks.com',
      telefone: '+5581999999999',
      cpf: '52998224725',
      crm: '12345',
      crmUf: 'PE',
      fotoPerfil: null,
      dataNascimento: '1990-01-01',
      ativo: true,
      perfilId: 2,
    };

    await createUser(payload, 'jwt-token');
    await updateUser(1, payload, 'jwt-token');
    await changePassword(1, { senhaAtual: 'temporary-test-password', novaSenha: 'different-test-password' }, 'jwt-token');
    await resetPassword('ana@hemodinks.com');
    await expect(deleteUser(1, 'jwt-token')).resolves.toBeUndefined();

    expect(requestSpy).toHaveBeenNthCalledWith(1, {
      url: '/api/users/',
      method: 'POST',
      data: payload,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(2, {
      url: '/api/users/1',
      method: 'PUT',
      data: payload,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(3, {
      url: '/api/users/1/password',
      method: 'PUT',
      data: { senhaAtual: 'temporary-test-password', novaSenha: 'different-test-password' },
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(4, {
      url: '/api/users/password/reset',
      method: 'POST',
      data: { email: 'ana@hemodinks.com' },
      headers: {
        'Content-Type': 'application/json',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(5, {
      url: '/api/users/1',
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
  });

  it('monta as chamadas de documentos do cadastro medico', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request');

    requestSpy
      .mockResolvedValueOnce(axiosResponse({ id: 2, arquivos: [] }))
      .mockResolvedValueOnce(axiosResponse({ id: 7, nomeOriginal: 'crm.pdf' }))
      .mockResolvedValueOnce(axiosResponse(undefined, 204));

    await getUser(2, 'jwt-token');
    await uploadUserArquivo(2, new File(['crm'], 'crm.pdf', { type: 'application/pdf' }), 'jwt-token');
    await expect(deleteUserArquivo(2, 7, 'jwt-token')).resolves.toBeUndefined();

    expect(requestSpy).toHaveBeenNthCalledWith(1, {
      url: '/api/users/2',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({
      url: '/api/users/2/arquivos',
      method: 'POST',
      data: expect.any(FormData),
      headers: {
        Authorization: 'Bearer jwt-token',
      },
    }));
    expect(requestSpy).toHaveBeenNthCalledWith(3, {
      url: '/api/users/2/arquivos/7',
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
  });

  it('consulta feriados nacionais pela API publica com axios', async () => {
    const requestSpy = vi.spyOn(publicApiClient, 'request').mockResolvedValueOnce(axiosResponse([
      { date: '2026-01-01', localName: 'Confraternizacao Universal', name: 'New Year', countryCode: 'BR', fixed: true, global: true, counties: null, launchYear: null, types: ['Public'] },
    ]));

    const result = await getBrazilPublicHolidays(2026);

    expect(result).toHaveLength(1);
    expect(requestSpy).toHaveBeenCalledWith({
      url: 'https://date.nager.at/api/v3/PublicHolidays/2026/BR',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
  });

  it('monta as chamadas de configuracao do sistema', async () => {
    vi.stubEnv('VITE_CLINICA_SLUG', 'hemodinks');
    const requestSpy = vi.spyOn(apiClient, 'request');

    requestSpy
      .mockResolvedValueOnce(axiosResponse({ id: 1, nomeEmpresa: 'Hemodinks', fotoEmpresa: null, dataCadastro: '2026-06-22T00:00:00Z', dataAtualizacao: null }))
      .mockResolvedValueOnce(axiosResponse({ id: 1, nomeEmpresa: 'Clinica Alfa', fotoEmpresa: 'data:image/png;base64,YnJhbmQ=', dataCadastro: '2026-06-22T00:00:00Z', dataAtualizacao: '2026-06-22T12:00:00Z' }));

    await expect(getSystemSettings()).resolves.toMatchObject({ nomeEmpresa: 'Hemodinks' });
    await expect(updateSystemSettings({
      nomeEmpresa: 'Clinica Alfa',
      fotoEmpresa: 'data:image/png;base64,YnJhbmQ=',
    }, 'jwt-token')).resolves.toMatchObject({ nomeEmpresa: 'Clinica Alfa' });

    expect(requestSpy).toHaveBeenNthCalledWith(1, {
      url: '/api/configuracoes-sistema/current',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Clinica-Slug': 'hemodinks',
      },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(2, {
      url: '/api/configuracoes-sistema/current',
      method: 'PUT',
      data: {
        nomeEmpresa: 'Clinica Alfa',
        fotoEmpresa: 'data:image/png;base64,YnJhbmQ=',
      },
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
        'X-Clinica-Slug': 'hemodinks',
      },
    });
  });

  it('extrai o contexto da clinica a partir do token JWT', () => {
    const token = createJwtToken({ clinicaId: '3', clinicaSlug: 'clinica-alfa' });

    expect(extractClinicaContextFromToken(token)).toEqual({
      clinicaId: 3,
      clinicaSlug: 'clinica-alfa',
    });
  });

  it('resolve slug de clinica a partir de hostname customizado', () => {
    expect(resolveClinicaSlugFromHostname('clinica-alfa.hemodinks.com')).toBe('clinica-alfa');
    expect(resolveClinicaSlugFromHostname('hemodinks-front-confirmation.onrender.com')).toBeNull();
    expect(resolveClinicaSlugFromHostname('localhost')).toBeNull();
  });

  it('normaliza mensagens de erro da API', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(apiError(400, { message: 'Email ja cadastrado' }));

    await expect(getUsers('jwt-token')).rejects.toThrow('Email ja cadastrado');
  });

  it.each([
    [0, 0, 0, 'Sistema temporariamente indisponível das 00:00 às 06:59 para manutenção dos dados.'],
    [6, 59, 59, 'Sistema temporariamente indisponível das 00:00 às 06:59 para manutenção dos dados.'],
    [7, 0, 0, 'Sistema temporariamente indisponível. Tente novamente mais tarde.'],
    [23, 59, 59, 'Sistema temporariamente indisponível. Tente novamente mais tarde.'],
  ])('informa indisponibilidade conforme o horario local %i:%i:%i', async (hour, minute, second, message) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 9, hour, minute, second));
    vi.spyOn(apiClient, 'request')
      .mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'))
      .mockRejectedValueOnce(apiError(502))
      .mockRejectedValueOnce(apiError(503))
      .mockRejectedValueOnce(apiError(504));

    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(getUsers('jwt-token')).rejects.toThrow(message);
    }
  });

  describe('banco retomando (503 database_unavailable)', () => {
    const resuming = (retryAfter?: string) => {
      const error = apiError(503, { code: 'database_unavailable', retryAfterSeconds: 5 });
      if (retryAfter && error.response) error.response.headers = { 'retry-after': retryAfter };
      return error;
    };

    it('repete a leitura respeitando o Retry-After até o banco voltar', async () => {
      vi.useFakeTimers();
      const request = vi.spyOn(apiClient, 'request')
        .mockRejectedValueOnce(resuming('3'))
        .mockRejectedValueOnce(resuming('3'))
        .mockResolvedValueOnce(axiosResponse({ items: [1] }));
      const pending = get('/api/pacientes', 'jwt-token');
      await vi.advanceTimersByTimeAsync(2_999);
      expect(request).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(request).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(3_000);
      await expect(pending).resolves.toEqual({ items: [1] });
      expect(request).toHaveBeenCalledTimes(3);
    });

    it('desiste quando o orçamento de espera acaba e explica o motivo', async () => {
      vi.useFakeTimers();
      const request = vi.spyOn(apiClient, 'request').mockRejectedValue(resuming('10'));
      const pending = get('/api/pacientes', 'jwt-token');
      const assertion = expect(pending).rejects.toMatchObject({
        status: 503,
        message: 'O sistema está retomando após um período sem uso. Aguarde alguns segundos e tente novamente.',
      });
      await vi.advanceTimersByTimeAsync(70_000);
      await assertion;
      // 60 s de orçamento com espera de 10 s: tentativas em 0, 10, ..., 60 s.
      expect(request).toHaveBeenCalledTimes(7);
    });

    it.each([
      ['POST', () => post('/api/pacientes', { nome: 'A' }, 'jwt-token')],
      ['PUT', () => put('/api/pacientes/1', { nome: 'A' }, 'jwt-token')],
      ['DELETE', () => del('/api/pacientes/1', 'jwt-token')],
    ])('nunca repete %s: a escrita pode ter sido gravada', async (_method, call) => {
      const request = vi.spyOn(apiClient, 'request').mockRejectedValueOnce(resuming('1'));
      await expect(call()).rejects.toThrow('O sistema está retomando');
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('não repete outros 503', async () => {
      const request = vi.spyOn(apiClient, 'request').mockRejectedValueOnce(apiError(503));
      await expect(get('/api/pacientes', 'jwt-token')).rejects.toMatchObject({ status: 503 });
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('interrompe a espera quando a requisição é cancelada', async () => {
      vi.useFakeTimers();
      const controller = new AbortController();
      const request = vi.spyOn(apiClient, 'request').mockRejectedValue(resuming('5'));
      const pending = get('/api/pacientes', 'jwt-token', { signal: controller.signal });
      const assertion = expect(pending).rejects.toBeInstanceOf(ApiError);
      await vi.advanceTimersByTimeAsync(1_000);
      controller.abort();
      await assertion;
      await vi.advanceTimersByTimeAsync(10_000);
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('não reenvia com o contexto antigo após logout durante a espera', async () => {
      vi.useFakeTimers();
      const request = vi.spyOn(apiClient, 'request')
        .mockRejectedValueOnce(resuming('5'))
        .mockResolvedValue(axiosResponse({ name: 'private patient' }));
      const pending = get('/api/pacientes', 'jwt-token');
      const assertion = expect(pending).rejects.toMatchObject({ status: 409 });
      await vi.advanceTimersByTimeAsync(1_000);
      advanceSessionEpoch();
      await vi.advanceTimersByTimeAsync(5_000);
      await assertion;
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('marca o erro com o código para a camada de consultas não repetir de novo', async () => {
      vi.spyOn(apiClient, 'request').mockRejectedValueOnce(resuming('1'));
      await expect(post('/api/pacientes', {}, 'jwt-token')).rejects.toMatchObject({
        status: 503, code: 'database_unavailable',
      });
    });

    it('renova o token no meio da espera e reenvia com o token novo dentro do mesmo orçamento', async () => {
      vi.useFakeTimers();
      const expired = expiredAccessToken();
      const unregister = registerSessionTokenResolver(async (token, force) => (force ? 'fresh-token' : token));
      const request = vi.spyOn(apiClient, 'request')
        .mockRejectedValueOnce(resuming('10'))
        .mockRejectedValueOnce(apiError(401))
        .mockRejectedValue(resuming('10'));
      try {
        const pending = get('/api/pacientes', expired);
        const assertion = expect(pending).rejects.toMatchObject({ code: 'database_unavailable' });
        await vi.advanceTimersByTimeAsync(120_000);
        await assertion;
        const calls = request.mock.calls.map(([config]) =>
          String(AxiosHeaders.from(config.headers as never).get('Authorization')));
        expect(calls[2]).toBe('Bearer fresh-token');
        // Orçamento único de 60 s: 0 s e 10 s (401) com o token velho, depois 10..60 s com o novo.
        expect(request).toHaveBeenCalledTimes(8);
      } finally { unregister(); }
    });
  });

  it('usa mensagem padrao para resposta 401', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(apiError(401));

    await expect(authenticate('email@teste.com', 'senha')).rejects.toThrow('Credenciais invalidas ou sessao expirada.');
  });

  it('baixa documentos privados com token bearer', async () => {
    const patientBlob = new Blob(['laudo'], { type: 'application/pdf' });
    const userBlob = new Blob(['crm'], { type: 'application/pdf' });
    const requestSpy = vi.spyOn(apiClient, 'request')
      .mockResolvedValueOnce(axiosResponse(patientBlob))
      .mockResolvedValueOnce(axiosResponse(userBlob));

    await expect(downloadPacienteArquivo(10, 3, 'jwt-token')).resolves.toBe(patientBlob);
    await expect(downloadUserArquivo(2, 7, 'jwt-token')).resolves.toBe(userBlob);

    expect(requestSpy).toHaveBeenNthCalledWith(1, {
      url: '/api/pacientes/10/arquivos/3/download',
      method: 'GET',
      responseType: 'blob',
      headers: { Authorization: 'Bearer jwt-token' },
    });
    expect(requestSpy).toHaveBeenNthCalledWith(2, {
      url: '/api/users/2/arquivos/7/download',
      method: 'GET',
      responseType: 'blob',
      headers: { Authorization: 'Bearer jwt-token' },
    });
  });

  it('notifica a aplicacao quando uma chamada autenticada retorna 401', async () => {
    const authExpiredHandler = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, authExpiredHandler);
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(apiError(401));

    await expect(getUsers('jwt-token')).rejects.toThrow('Credenciais invalidas ou sessao expirada.');

    expect(authExpiredHandler).toHaveBeenCalledTimes(1);
    window.removeEventListener(AUTH_EXPIRED_EVENT, authExpiredHandler);
  });

  it('preserva a sessão quando a validação sofre conflito temporário no banco', async () => {
    const authExpiredHandler = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, authExpiredHandler);
    const request = vi.spyOn(apiClient, 'request')
      .mockRejectedValueOnce(apiError(503, { code: 'session_validation_busy' }))
      .mockResolvedValueOnce(axiosResponse({ items: [] }));
    try {
      await expect(get('/api/grupos-medicos/', 'jwt-token')).rejects.toMatchObject({
        status: 503,
      });
      expect(authExpiredHandler).not.toHaveBeenCalled();
      await expect(get('/api/grupos-medicos/', 'jwt-token')).resolves.toEqual({ items: [] });
      expect(request).toHaveBeenCalledTimes(2);
      expect(authExpiredHandler).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(AUTH_EXPIRED_EVENT, authExpiredHandler);
    }
  });

  it('traduz respostas 403 para uma mensagem amigável em toda chamada da API', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(apiError(403));

    await expect(getUsers('jwt-token')).rejects.toThrow('Operação não permitida.');
  });

  it('nao encerra a sessao quando apenas uma foto protegida retorna 401', async () => {
    const authExpiredHandler = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, authExpiredHandler);
    vi.spyOn(apiClient, 'request').mockRejectedValueOnce(apiError(401));

    await expect(getUserProfilePhoto(99, 'jwt-token')).rejects.toThrow('Credenciais invalidas ou sessao expirada.');

    expect(authExpiredHandler).not.toHaveBeenCalled();
    window.removeEventListener(AUTH_EXPIRED_EVENT, authExpiredHandler);
  });

  it('usa mensagem especifica ao falhar consulta de feriados nacionais', async () => {
    vi.spyOn(publicApiClient, 'request').mockRejectedValueOnce(apiError(503));

    await expect(getBrazilPublicHolidays(2026)).rejects.toThrow('Nao foi possivel carregar feriados nacionais.');
  });

  it('mantem o carregamento de observacoes do paciente no servico dedicado', async () => {
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValueOnce(axiosResponse([]));

    await getPacienteObservacoes(10, 'jwt-token');

    expect(requestSpy).toHaveBeenCalledWith({
      url: '/api/pacientes/10/observacoes',
      timeout: 60_000,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt-token',
      },
    });
  });
  it('preserves timeout metadata and sanitizes unexpected server failures', async () => {
    vi.spyOn(apiClient, 'request')
      .mockRejectedValueOnce(new AxiosError('internal connection details', 'ECONNABORTED'))
      .mockRejectedValueOnce(apiError(500, { message: 'internal stack trace' }));
    await expect(get('/api/public/clinicas')).rejects.toMatchObject({
      name: 'ApiError', code: 'ECONNABORTED',
    });
    const error = await get('/api/public/clinicas').catch(error => error);
    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw error;
    expect(error.status).toBe(500);
    expect(error.message).not.toContain('stack trace');
  });

  it('forwards cancellation and allows explicit read timeout overrides', async () => {
    const controller = new AbortController();
    const requestSpy = vi.spyOn(apiClient, 'request').mockResolvedValue(axiosResponse([]));
    await get('/api/public/clinicas', undefined, { signal: controller.signal, timeout: 10_000 });
    expect(requestSpy).toHaveBeenCalledWith(expect.objectContaining({ signal: controller.signal, timeout: 10_000 }));
  });

});

it('discards private responses arriving after logout or a clinic change', async () => {
  let complete!: (value: AxiosResponse<unknown>) => void;
  vi.spyOn(apiClient, 'request').mockReturnValueOnce(new Promise(resolve => { complete = resolve; }));
  const pending = get('/api/pacientes', 'test-bearer');
  const assertion = expect(pending).rejects.toMatchObject({ status: 409 });
  advanceSessionEpoch();
  complete(axiosResponse({ name: 'private patient' }));
  await assertion;
});

function expiredAccessToken() {
  return 'h.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) - 60 })) + '.s';
}

it('does not send a private request if context changes while resolving its token', async () => {
  let complete!: (token: string) => void;
  const unregister = registerSessionTokenResolver(() => new Promise(resolve => { complete = resolve; }));
  const request = vi.spyOn(apiClient, 'request').mockReset().mockResolvedValue(axiosResponse({ patient: 'clinic A' }));
  try {
    const pending = post('/api/pacientes', { nome: 'A' }, 'old-token');
    const assertion = expect(pending).rejects.toMatchObject({ status: 409 });
    advanceSessionEpoch();
    complete('old-token');
    await assertion;
    expect(request).not.toHaveBeenCalled();
  } finally { unregister(); vi.restoreAllMocks(); }
});

it('discards a delayed private failure without expiring the current session', async () => {
  let reject!: (error: unknown) => void;
  const expired = vi.fn();
  window.addEventListener(AUTH_EXPIRED_EVENT, expired);
  vi.spyOn(apiClient, 'request').mockReset().mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
  try {
    const pending = get('/api/pacientes', 'old-token');
    const assertion = expect(pending).rejects.toMatchObject({ status: 409 });
    advanceSessionEpoch();
    reject(apiError(401));
    await assertion;
    expect(expired).not.toHaveBeenCalled();
  } finally { window.removeEventListener(AUTH_EXPIRED_EVENT, expired); vi.restoreAllMocks(); }
});

it('does not retry a read if context changes while renewing its token', async () => {
  const token = expiredAccessToken();
  let complete!: (token: string) => void;
  let started!: () => void;
  const renewalStarted = new Promise<void>(resolve => { started = resolve; });
  const unregister = registerSessionTokenResolver(async (_token, force) => {
    if (!force) return token;
    started();
    return new Promise(resolve => { complete = resolve; });
  });
  const request = vi.spyOn(apiClient, 'request').mockReset().mockRejectedValueOnce(apiError(401)).mockResolvedValue(axiosResponse({ patient: 'clinic A' }));
  try {
    const pending = get('/api/pacientes', token);
    const assertion = expect(pending).rejects.toMatchObject({ status: 409 });
    await renewalStarted;
    advanceSessionEpoch();
    complete(token);
    await assertion;
    expect(request).toHaveBeenCalledTimes(1);
  } finally { unregister(); vi.restoreAllMocks(); }
});

it.each(['POST', 'PUT', 'DELETE'])('does not replay %s after renewing an expired token', async method => {
  const token = expiredAccessToken();
  const resolver = vi.fn(async (_token: string, force: boolean) => force ? 'renewed-token' : token);
  const unregister = registerSessionTokenResolver(resolver);
  const expired = vi.fn();
  window.addEventListener(AUTH_EXPIRED_EVENT, expired);
  const request = vi.spyOn(apiClient, 'request').mockReset().mockRejectedValueOnce(apiError(401));
  try {
    const config = { headers: { 'Idempotency-Key': 'not-proof-of-server-support' } };
    const action = method === 'POST' ? post('/api/example', {}, token, config)
      : method === 'PUT' ? put('/api/example', {}, token, config) : del('/api/example', token, config);
    await expect(action).rejects.toMatchObject({ status: 409, code: 'session_write_retry_required' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(resolver).toHaveBeenLastCalledWith(token, true);
    expect(expired).not.toHaveBeenCalled();
  } finally { unregister(); window.removeEventListener(AUTH_EXPIRED_EVENT, expired); }
});

it('retries an expired authenticated GET only once after renewal', async () => {
  const token = expiredAccessToken();
  const unregister = registerSessionTokenResolver(async (_token, force) => force ? 'renewed-token' : token);
  const request = vi.spyOn(apiClient, 'request').mockReset().mockRejectedValueOnce(apiError(401))
    .mockResolvedValueOnce(axiosResponse({ ok: true }));
  try {
    await expect(get('/api/example', token)).resolves.toEqual({ ok: true });
    expect(request).toHaveBeenCalledTimes(2);
    expect(String(request.mock.calls[1][0].headers)).toContain('Bearer renewed-token');
  } finally { unregister(); }
});

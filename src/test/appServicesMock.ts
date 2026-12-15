import { vi } from 'vitest';

// Factory for `vi.mock('./services', ...)` in App-level tests. It must stay free of
// imports from '../services' so the mocked module can be built without a cycle.
export function createServicesMock() {
  return {
    AUTH_EXPIRED_EVENT: 'hemodinks:auth-expired',
    DEFAULT_SYSTEM_SETTINGS: {
      id: 1,
      nomeEmpresa: 'Hemodinks',
      fotoEmpresa: null,
      dataCadastro: '',
      dataAtualizacao: null,
    },
    authenticate: vi.fn(),
    resolveLoginClinics: vi.fn(),
    listPublicClinics: vi.fn(),
    listPlatformClinics: vi.fn(),
    createPlatformClinic: vi.fn(),
    updatePlatformClinic: vi.fn(),
    deactivatePlatformClinic: vi.fn(),
    selectSessionClinic: vi.fn(),
    completeAgendaEvent: vi.fn(),
    createAgendaEvent: vi.fn(),
    deleteAgendaEvent: vi.fn(),
    getAgendaEvents: vi.fn(),
    // Painel de auditoria em Opções: sem estes mocks a consulta quebrava e o erro remontava a tela no meio dos testes.
    getAuditoriaConfiguracao: vi.fn(),
    updateAuditoriaConfiguracao: vi.fn(),
    // #439: consultados em Opções. Sem mock, o erro do vitest aparecia num alerta focado e roubava o foco
    // de quem estava digitando (ex.: o código da troca de email), deixando os testes instáveis.
    getPendenciasCirurgiaConfiguracao: vi.fn(async () => ({ dias: 7, exigirOpme: false, exigirDocumento: false })),
    getMensagensWhatsapp: vi.fn(async () => ({ preOperatorio: '', posOperatorio: '', lembreteConsulta: '' })),
    getAgendaMedicalUsers: vi.fn(),
    getAgendaNotificationRecipientOptions: vi.fn(),
    getBrazilPublicHolidays: vi.fn(),
    markAgendaNotificationsAsRead: vi.fn(),
    updateAgendaEvent: vi.fn(),
    getDashboardNotifications: vi.fn(),
    getPlatformNotifications: vi.fn(),
    markPlatformNotificationsAsRead: vi.fn(),
    sendSupportMessage: vi.fn(),
    getDashboardSummary: vi.fn(),
    // Indicadores do painel (#462): sem o mock, o import faltava e o ErrorBoundary remontava o painel nos testes.
    getIndicadoresClinica: vi.fn(async () => null),
    // #541: Faturamento, Histórico, Relatórios e Opções consultam o valor combinado ao abrir.
    getPagoXCombinado: vi.fn(async () => ({
      modelo: 'percentual-por-convenio', modeloPadrao: 'percentual-por-convenio', percentualPadrao: 50, convenios: [], itens: [],
      total: { comparadas: 0, abaixoDoCombinado: 0, semPreco: 0, semValorPago: 0, emAberto: 0, combinado: 0, pago: 0, explicadoPorGlosa: 0, semExplicacao: 0, pagoAMais: 0 },
    })),
    getValorCombinadoConfiguracao: vi.fn(async () => ({ modelo: 'percentual-por-convenio', percentualPadrao: 50, convenios: [] })),
    updateModeloValorCombinado: vi.fn(),
    updateConvenioPercentual: vi.fn(),
    getConvenioPrecos: vi.fn(async () => []),
    saveConvenioPreco: vi.fn(),
    deleteConvenioPreco: vi.fn(),
    getCurrentLicenca: vi.fn(),
    getSystemSettings: vi.fn(),
    getSystemSettingsCompanyPhoto: vi.fn(),
    getAllCbhpmGeral: vi.fn(),
    getCbhpmGeral: vi.fn(),
    getConvenios: vi.fn(),
    getHospitais: vi.fn(),
    getMedicalGroup: vi.fn(),
    getMedicalGroups: vi.fn(),
    getMonitoringErrors: vi.fn(),
    clearMonitoringErrors: vi.fn(),
    getScopedMedicalUsers: vi.fn(),
    getOpmeFornecedores: vi.fn(),
    getMotivosGlosa: vi.fn(),
    getUsers: vi.fn(),
    getUser: vi.fn(),
    getUserProfilePhoto: vi.fn(),
    getPaciente: vi.fn(),
    getPacienteObservacoes: vi.fn(),
    getPacientes: vi.fn(),
    getSolicitacoesCirurgiaCalendario: vi.fn(),
    getClimaMunicipios: vi.fn(),
    getClimaPrevisao: vi.fn(),
    getClimaAlertas: vi.fn(),
    getNoticiasSaude: vi.fn(),
    getNoticiasGoogle: vi.fn(),
    registrarAlteracaoConfiguracao: vi.fn(),
    getAuditoriaConfiguracoes: vi.fn(),
    createPacienteObservacao: vi.fn(),
    markPacienteObservacoesAsRead: vi.fn(),
    createUser: vi.fn(),
    createPaciente: vi.fn(),
    updatePaciente: vi.fn(),
    deletePaciente: vi.fn(),
    uploadPacienteArquivo: vi.fn(),
    deletePacienteArquivo: vi.fn(),
    downloadPacienteArquivo: vi.fn(),
    updateUser: vi.fn(),
    deleteUser: vi.fn(),
    downloadUserArquivo: vi.fn(),
    changePassword: vi.fn(),
    confirmPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
    getCurrentLegalAcceptance: vi.fn(),
    acceptCurrentLegalDocuments: vi.fn(),
    getCurrentPrivacyPreference: vi.fn(),
    updateCurrentPrivacyPreference: vi.fn(),
    updateSystemSettings: vi.fn(),
  };
}

// MfaSettingsPanel importa de '../../services/mfaService' (fora do índice mockado acima). Sem este mock, os testes de
// App que abrem Opções faziam GET /api/users/me/mfa de verdade: com uma API local em localhost:5000, o 401 encerrava a
// sessão no meio do teste ("Sua sessao expirou"); no CI, sem nada na porta, só falhava a rede.
export function createMfaServiceMock() {
  return {
    getMfaStatus: vi.fn(async () => ({ elegivel: false, habilitado: false, codigosRecuperacaoRestantes: 0 })),
    beginMfaSetup: vi.fn(),
    activateMfa: vi.fn(),
    deactivateMfa: vi.fn(),
  };
}

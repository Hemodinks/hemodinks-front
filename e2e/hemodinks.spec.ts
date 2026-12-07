import { registerCalculatorCases } from './calculator-cases';
import { registerPerformanceRefetchCases } from './performance-refetch-cases';
import { registerAgendaEmailCases } from './agenda-email-cases';
import { registerSurgeryTypeCases } from './surgery-type-cases';
import { registerTenantIsolationCases } from './tenant-isolation-cases';
import { registerResponsiveSmokeCases } from './responsive-smoke-cases';
import { registerMobileOverflowCases } from './mobile-overflow-cases';
import { registerAccessibilityAuditCases } from './accessibility-audit-cases';
import { registerResponsiveA11yRefinementCases } from './responsive-a11y-refinement-cases';
import { registerReportChecklistCases } from './report-checklist-cases';
import { registerAuthRateLimitCases } from './auth-rate-limit-cases';
import { registerMfaLoginCases } from './mfa-login-cases';
import { registerBillingHistoryDeleteCases } from './billing-history-delete-cases';
import { enforceProductionCsp, expectNoCspViolations } from './csp-guard';
import { registerPasswordPolicyCases } from './password-policy-cases';
import { registerSecurityObservationCases } from './security-observation-cases';
import { registerActiveSessionsCases } from './active-sessions-cases';
import { registerSensitiveIdentityCases } from './sensitive-identity-cases';
import { registerAgendaAllDayCases } from './agenda-all-day-cases';
import { registerAgendaViewCases } from './agenda-view-cases';
import { registerAgendaRecipientCases } from './agenda-recipient-cases';
import { registerAgendaMonthCases } from './agenda-month-cases';
import { registerAgendaResponsiveCases } from './agenda-responsive-cases';
import { registerSettingsLayoutCases } from './settings-layout-cases';
import { registerLoginRecoveryLayoutCases } from './login-recovery-layout-cases';
import { registerSupportLayoutCases } from './support-layout-cases';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { TUTORIALS, type TutorialId } from '../src/features/tutorials/tutorialRegistry';
import { getTutorialNarration } from '../src/features/tutorials/tutorialNarration';
import { TUTORIAL_MEDIA } from '../scripts/tutorials/library-config';
import { registerPatientFormTests } from './patient-form-cases';
import { registerPatientListTests } from './patient-list-cases';
import { registerFormRouteCases } from './form-route-cases';
import { applyThemeForAudit, settleStyleTransitions } from './theme-audit';

// Tema pelo menu "Visual do sistema" (substitui o antigo botão de tema). Fecha o menu ao final.
async function chooseTheme(page: Page, option: 'Claro' | 'Escuro') {
  const menu = page.getByRole('group', { name: 'Visual do sistema' });
  if (!(await menu.count())) await page.getByRole('button', { name: 'Visual do sistema', exact: true }).click();
  await menu.getByRole('button', { name: option, exact: true }).click();
  if (await menu.count()) await page.keyboard.press('Escape');
}


const LOGIN_PASSWORD = ['acesso', 'teste', 'ci'].join('-');

registerPerformanceRefetchCases({ setup: mockApi, login: loginViaUi });

test.beforeEach(async ({ page, baseURL }, testInfo) => {
  await enforceProductionCsp(page, baseURL);
  page.on('pageerror', (error) => {
    console.error(`[browser pageerror] ${error.stack ?? error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(`[browser console] ${message.text()}`);
  });
  if (!testInfo.title.startsWith('privacidade:')) {
    await page.addInitScript(() => {
      localStorage.setItem('hemodinks.privacy-consent', JSON.stringify({
        necessary: true,
        version: '1.2',
        updatedAt: '2026-09-03T12:00:00.000Z',
        preferences: true,
        analytics: false,
      }));
    });
  }
});

// #310: build de produção com a CSP real (playwright.csp.config.ts) não pode ter violação.
test.afterEach(async ({ page }, testInfo) => expectNoCspViolations(page, testInfo));

function mockSessionToken(id: number) {
  const payload = { sid: `mock-session-${id}`, usuarioGlobalId: id, usuarioClinicaId: id,
    clinicaId: 1, clinicaSlug: 'clinica-hemodinks', exp: Math.floor(Date.now() / 1000) + 3600 };
  return `test.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
}

const session = {
  token: mockSessionToken(99),
  user: {
    id: 99,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'George Marcone',
    email: 'gmarcone@gmail.com',
    cpf: '00000000191',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 1,
    perfilNome: 'Administrador',
  },
};

const superAdminSession = {
  token: mockSessionToken(100),
  user: {
    id: 100,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'Super Administrador',
    email: 'superadmin@hemodinks.com',
    cpf: '39053344705',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 5,
    perfilNome: 'SuperAdministrador',
  },
};

const patientSession = {
  token: mockSessionToken(20),
  user: {
    id: 20,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'Paciente Hemodinks',
    email: 'paciente@hemodinks.com',
    cpf: '11144477735',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 3,
    perfilNome: 'Pacientes',
  },
};

const tutorialRecordingSession = {
  token: mockSessionToken(900),
  user: {
    id: 900,
    clinicaId: 1,
    clinicaSlug: 'clinica-hemodinks',
    nome: 'Usuário Fictício',
    email: 'tutorial@example.invalid',
    cpf: '00000000000',
    fotoPerfil: null,
    precisaTrocarSenha: false,
    perfilId: 1,
    perfilNome: 'Administrador',
  },
};

const paciente = {
  id: 10,
  tipoCirurgia: 'Eletiva',
  userId: 20,
  data: '2026-06-01T00:00:00Z',
  dataAtendimento: '2026-06-01T00:00:00Z',
  nomePaciente: 'Paciente Hemodinks',
  hospitalId: 1,
  hospital: 'Santa Clara - Mater Dei',
  medicoUserId: 1,
  medico: 'Dra. Ana',
  convenioId: 7,
  convenio: 'Particular',
  cbhpmCodigo: '1.01.01.01-2',
  cbhpmPorte: '2B',
  procedimento: 'Consulta',
  procedimentos: [
    {
      cbhpmCodigo: '1.01.01.01-2',
      cbhpmPorte: '2B',
      procedimento: 'Consulta',
      valorReferencia: null,
      ordem: 1,
    },
  ],
  autorizacao: 'AUT-1',
  pagamento: 'Pix',
  repasseGlosa: 'Sem glosa',
  statusPago: true,
  cpf: '11144477735',
  email: 'paciente@hemodinks.com',
  telefone: '+5581998888888',
  fotoPerfil: null,
  dataNascimento: '1992-05-10T00:00:00Z',
  ativo: true,
  arquivosCount: 0,
  arquivos: [],
};

const cbhpmItem = {
  id: 1,
  codigo: '1.01.01.01-2',
  porte: '2B',
  procedimento: 'Consulta',
  valorReferencia: 120,
};

const opmeFornecedor = {
  idFornecedor: 1,
  fornecedor: 'Promedom',
};

const user = {
  id: 1,
  nome: 'Ana Hemodinks',
  email: 'ana@hemodinks.com',
  telefone: '+5581999999999',
  cpf: '52998224725',
  crm: '12345',
  crmUf: 'PE',
  fotoPerfil: null,
  dataCadastro: '2026-06-01T00:00:00Z',
  dataNascimento: '1990-01-01T00:00:00Z',
  ativo: true,
  precisaTrocarSenha: false,
  perfilId: 2,
  perfilNome: 'Medicos',
  arquivosCount: 0,
  arquivos: [],
};

const agendaEvent = {
  id: 30,
  userId: 99,
  medicalUserId: null,
  medicalUserName: null,
  title: 'Evento existente',
  description: 'Criado pelo mock',
  start: '2026-06-11T12:00:00.000Z',
  end: '2026-06-11T13:00:00.000Z',
  notifyMedicalProfile: false,
  notifyUser: true,
  reminderPeriodMinutes: 1440,
  isCompleted: false,
};

function paged<T>(items: T[]) {
  return {
    items,
    page: 1,
    pageSize: 10,
    totalItems: items.length,
    totalPages: 1,
  };
}

type Payload = Record<string, unknown>;

function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toTimeInputValue(date: Date) {
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${hours}:${minutes}`;
}

function buildPacienteFromPayload(id: number, payload: Payload) {
  const procedimentos = Array.isArray(payload.procedimentos)
    ? payload.procedimentos
    : paciente.procedimentos;

  return {
    ...paciente,
    id,
    tipoCirurgia: String(payload.tipoCirurgia ?? paciente.tipoCirurgia),
    userId: Number(payload.userId ?? paciente.userId),
    data: typeof payload.data === 'string' ? payload.data : paciente.data,
    nomePaciente: String(payload.nomePaciente ?? paciente.nomePaciente),
    hospitalId: Number(payload.hospitalId ?? paciente.hospitalId),
    hospital: String(payload.hospital ?? paciente.hospital),
    medicoUserId: Number(payload.medicoUserId ?? paciente.medicoUserId),
    medico: String(payload.medico ?? paciente.medico),
    convenioId: Number(payload.convenioId ?? paciente.convenioId),
    convenio: String(payload.convenio ?? paciente.convenio),
    cbhpmCodigo: String(payload.cbhpmCodigo ?? paciente.cbhpmCodigo),
    cbhpmPorte: String(payload.cbhpmPorte ?? paciente.cbhpmPorte),
    procedimento: String(payload.procedimento ?? paciente.procedimento),
    procedimentos,
    autorizacao: String(payload.autorizacao ?? paciente.autorizacao),
    pagamento: String(payload.pagamento ?? paciente.pagamento),
    repasseGlosa: String(payload.repasseGlosa ?? paciente.repasseGlosa),
    statusPago: Boolean(payload.statusPago ?? paciente.statusPago),
    cpf: String(payload.cpf ?? paciente.cpf),
    email: String(payload.email ?? paciente.email),
    telefone: String(payload.telefone ?? paciente.telefone),
    dataNascimento: String(payload.dataNascimento ?? paciente.dataNascimento),
    ativo: Boolean(payload.ativo ?? paciente.ativo),
  };
}

function buildUserFromPayload(id: number, payload: Payload) {
  return {
    ...user,
    id,
    nome: String(payload.nome ?? user.nome),
    email: String(payload.email ?? user.email),
    telefone: String(payload.telefone ?? user.telefone),
    cpf: String(payload.cpf ?? user.cpf),
    crm: String(payload.crm ?? ''),
    crmUf: String(payload.crmUf ?? ''),
    dataNascimento: String(payload.dataNascimento ?? user.dataNascimento),
    ativo: Boolean(payload.ativo ?? true),
    perfilId: Number(payload.perfilId ?? user.perfilId),
    perfilNome: Number(payload.perfilId ?? user.perfilId) === 1 ? 'Administrador' : user.perfilNome,
  };
}

function buildAgendaEventFromPayload(id: number, payload: Payload) {
  return {
    ...agendaEvent,
    id,
    title: String(payload.title ?? agendaEvent.title),
    description: typeof payload.description === 'string' ? payload.description : null,
    start: String(payload.start ?? agendaEvent.start),
    end: String(payload.end ?? agendaEvent.end),
    medicalUserId: typeof payload.medicalUserId === 'number' ? payload.medicalUserId : null,
    notifyMedicalProfile: Boolean(payload.notifyMedicalProfile),
    notifyUser: Boolean(payload.notifyUser),
    reminderPeriodMinutes: payload.reminderPeriodMinutes == null ? null : Number(payload.reminderPeriodMinutes),
  };
}

async function loginViaUi(page: Page, initialRoute = '/', loginSession = session) {
  const restored = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/restaurar');
  await page.goto(initialRoute);
  if ((await restored).ok()) return;
  await expect(page.locator('#login-password')).toBeVisible();
  await page.getByLabel('Email').fill(loginSession.user.email);
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

async function mockApi(page: Page, loginSession = session, options: {
  sanitizedTutorial?: boolean;
  billingAmount?: string;
  legalAcceptanceRequired?: boolean;
  privacyPreference?: { preferences: boolean; analytics: boolean } | null;
  clinicCnpj?: string | null;
} = {}) {
  const sanitizedPatient = options.sanitizedTutorial ? {
    ...paciente,
    nomePaciente: 'Registro Fictício 001',
    hospital: 'Hospital Demonstração',
    medico: 'Profissional Fictício',
    cpf: '',
    email: '',
    telefone: '',
    autorizacao: 'DEMO-001',
  } : { ...paciente, pagamento: options.billingAmount ?? paciente.pagamento };
  const state = {
    token: loginSession.token,
    authenticated: false,
    restorationCount: 0,
    users: [user],
    pacientes: [sanitizedPatient],
    events: [agendaEvent],
    loginPayload: null as Payload | null,
    createdUserPayload: null as Payload | null,
    updatedUserPayload: null as Payload | null,
    createdPacientePayload: null as Payload | null,
    updatedPacientePayload: null as Payload | null,
    createdEventPayload: null as Payload | null,
    legalAccepted: !options.legalAcceptanceRequired,
    legalAcceptancePayload: null as Payload | null,
    privacyPreference: options.privacyPreference === undefined
      ? { preferences: true, analytics: false }
      : options.privacyPreference,
    privacyPreferencePayload: null as Payload | null,
    clinic: {
      id: 1,
      nome: 'Clínica Hemodinks',
      slug: 'clinica-hemodinks',
      cnpj: options.clinicCnpj === undefined ? '11222333000181' : options.clinicCnpj,
      fotoUrl: null,
      ativa: true,
      plano: 'Completa',
      modulosLiberados: ['usuarios', 'pacientes', 'faturamento', 'grupos-medicos', 'agenda'],
      assinaturaStatus: 'Ativa',
      trialAte: null,
      assinaturaValidaAte: '2027-06-01T00:00:00Z',
      limiteUsuarios: 100,
      usuarios: 2,
      dataCadastro: '2026-01-01T00:00:00Z',
      dataAtualizacao: null as string | null,
    },
  };

  await page.route('https://date.nager.at/**', (route) => route.fulfill({ json: [] }));
  await page.route('http://localhost:5000/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path === '/api/warmup') return route.fulfill({ status: 204 });
    const method = request.method();

    // This UI suite simulates server session state. Real cookies/rotation are covered
    // by login-real-api.spec.ts against the isolated backend, not by this mock.
    if (path === '/api/session/restaurar' && method === 'POST') {
      state.restorationCount++;
      expect(request.headers()['x-session-refresh']).toBe('1');
      return state.authenticated
        ? route.fulfill({ json: { ...loginSession.user, token: loginSession.token } })
        : route.fulfill({ status: 401, json: {} });
    }
    if (path === '/api/session/sair' && method === 'POST') {
      expect(request.headers()['x-session-refresh']).toBe('1');
      if (request.headers().authorization === `Bearer ${loginSession.token}`) state.authenticated = false;
      return route.fulfill({ status: 204 });
    }
    if (path === '/api/session/atividade' && method === 'POST')
      return route.fulfill({ json: { idleTimeoutMinutes: 30 } });
    if (path === '/api/session/renovar' && method === 'POST')
      return state.authenticated
        ? route.fulfill({ json: { token: loginSession.token, idleTimeoutMinutes: 30 } })
        : route.fulfill({ status: 401, json: {} });

    if (path === '/api/users/login-context' && method === 'POST') {
      return route.fulfill({ json: { clinicas: [{
        clinicaId: loginSession.user.clinicaId,
        nome: 'Clínica Hemodinks',
        slug: loginSession.user.clinicaSlug,
      }] } });
    }

    if (path === '/api/public/clinicas') {
      return route.fulfill({
        json: [{ id: 1, nome: 'Clínica Hemodinks', slug: 'clinica-hemodinks', fotoUrl: null }],
      });
    }

    if (path === '/api/platform/clinicas') {
      return route.fulfill({ json: [state.clinic] });
    }

    if (path === '/api/platform/clinicas/1/equipes') {
      return route.fulfill({ json: [] });
    }

    if (path === '/api/platform/clinicas/1/equipes/usuarios') {
      return route.fulfill({ json: [] });
    }

    if (path === '/api/platform/clinicas/1') {
      if (method === 'PUT') {
        const payload = request.postDataJSON() as Payload;
        state.clinic = {
          ...state.clinic,
          nome: String(payload.nome ?? state.clinic.nome),
          slug: String(payload.slug ?? state.clinic.slug),
          cnpj: String(payload.cnpj ?? state.clinic.cnpj),
          dataAtualizacao: '2026-09-04T12:00:00Z',
        };
      }
      return route.fulfill({ json: state.clinic });
    }

    if (path === '/api/users/authenticate' && method === 'POST') {
      state.loginPayload = request.postDataJSON() as Payload;
      state.authenticated = true;
      return route.fulfill({
        json: {
          id: loginSession.user.id,
          clinicaId: loginSession.user.clinicaId,
          clinicaSlug: loginSession.user.clinicaSlug,
          nome: loginSession.user.nome,
          email: loginSession.user.email,
          token: loginSession.token,
          cpf: loginSession.user.cpf,
          fotoPerfil: loginSession.user.fotoPerfil,
          precisaTrocarSenha: false,
          perfilId: loginSession.user.perfilId,
          perfilNome: loginSession.user.perfilNome,
        },
      });
    }

    if (path === '/api/legal-acceptances/current') {
      if (method === 'POST') {
        state.legalAcceptancePayload = request.postDataJSON() as Payload;
        state.legalAccepted = true;
      }

      return route.fulfill({
        json: {
          requiresAcceptance: !state.legalAccepted,
          termsOfUse: {
            documentType: 'TermsOfUse',
            currentVersion: '1.1',
            acceptedVersion: state.legalAccepted ? '1.1' : null,
            acceptedAtUtc: state.legalAccepted ? '2026-09-03T15:30:00Z' : null,
            isCurrent: state.legalAccepted,
          },
          privacyNotice: {
            documentType: 'PrivacyNoticeAcknowledgement',
            currentVersion: '1.2',
            acceptedVersion: state.legalAccepted ? '1.2' : null,
            acceptedAtUtc: state.legalAccepted ? '2026-09-03T15:30:00Z' : null,
            isCurrent: state.legalAccepted,
          },
        },
      });
    }

    if (path === '/api/privacy-preferences/current') {
      if (method === 'PUT') {
        const payload = request.postDataJSON() as Payload;
        state.privacyPreferencePayload = payload;
        state.privacyPreference = {
          preferences: Boolean(payload.preferencesEnabled),
          analytics: Boolean(payload.analyticsEnabled),
        };
      }

      return route.fulfill({
        json: {
          hasPreference: state.privacyPreference !== null,
          currentDocumentVersion: '1.2',
          documentVersion: state.privacyPreference ? '1.2' : null,
          preferencesEnabled: state.privacyPreference?.preferences ?? false,
          analyticsEnabled: state.privacyPreference?.analytics ?? false,
          acceptedAtUtc: state.privacyPreference ? '2026-09-03T15:30:00Z' : null,
          updatedAtUtc: state.privacyPreference ? '2026-09-03T15:30:00Z' : null,
        },
      });
    }

    if (path === '/api/dashboard/summary') {
      return route.fulfill({
        json: {
          usersCount: state.users.length,
          activeUsersCount: state.users.filter((item) => item.ativo).length,
          pacientesCount: state.pacientes.length,
          activePatientsCount: state.pacientes.filter((item) => item.ativo).length,
          pendingPaymentsCount: 0,
          patientFilesCount: 0,
          upcomingEventsCount: state.events.length,
        },
      });
    }

    if (path === '/api/dashboard/notifications') {
      return route.fulfill({ json: [] });
    }

    if (path === '/api/users/') {
      if (method === 'POST') {
        const payload = request.postDataJSON() as Payload;
        const createdUser = buildUserFromPayload(2, payload);
        state.createdUserPayload = payload;
        state.users = [createdUser, ...state.users];

        return route.fulfill({ json: createdUser });
      }

      return route.fulfill({ json: paged(state.users) });
    }

    const userMatch = path.match(/^\/api\/users\/(\d+)$/);
    if (userMatch) {
      const id = Number(userMatch[1]);

      if (method === 'PUT') {
        const payload = request.postDataJSON() as Payload;
        const updatedUser = buildUserFromPayload(id, payload);
        state.updatedUserPayload = payload;
        state.users = state.users.map((item) => (item.id === id ? updatedUser : item));

        return route.fulfill({ json: updatedUser });
      }

      if (method === 'DELETE') {
        state.users = state.users.filter((item) => item.id !== id);
        return route.fulfill({ status: 204, body: '' });
      }

      return route.fulfill({ json: state.users.find((item) => item.id === id) ?? user });
    }

    if (path === '/api/pacientes/') {
      if (method === 'POST') {
        const payload = request.postDataJSON() as Payload;
        const createdPaciente = buildPacienteFromPayload(11, payload);
        state.createdPacientePayload = payload;
        state.pacientes = [createdPaciente, ...state.pacientes];

        return route.fulfill({ json: createdPaciente });
      }

      return route.fulfill({ json: paged(state.pacientes) });
    }

    const pacienteMatch = path.match(/^\/api\/pacientes\/(\d+)$/);
    if (pacienteMatch) {
      const id = Number(pacienteMatch[1]);

      if (method === 'DELETE') {
        state.pacientes = state.pacientes.filter(item => item.id !== id);
        return route.fulfill({ status: 204 });
      }

      if (method === 'PUT') {
        const payload = request.postDataJSON() as Payload;
        const updatedPaciente = buildPacienteFromPayload(id, payload);
        state.updatedPacientePayload = payload;
        state.pacientes = state.pacientes.map((item) => (item.id === id ? updatedPaciente : item));

        return route.fulfill({ json: updatedPaciente });
      }

      return route.fulfill({ json: state.pacientes.find((item) => item.id === id) ?? paciente });
    }

    if (path === '/api/hospitais/') {
      return route.fulfill({ json: [{ id: 1, nome: 'Santa Clara - Mater Dei' }] });
    }

    if (path === '/api/convenios/') {
      return route.fulfill({ json: [{ idConvenio: 7, descricaoConvenio: 'Particular' }] });
    }

    if (path === '/api/opme/') {
      return route.fulfill({ json: [opmeFornecedor] });
    }

    if (path === '/api/faturamentos-medicos/') {
      return route.fulfill({ json: paged(state.pacientes) });
    }

    if (path === '/api/faturamentos-medicos/historico/arquivos') {
      return route.fulfill({ json: [] });
    }

    if (path === '/api/grupos-medicos/') {
      return route.fulfill({ json: paged([{
        id: 1,
        nome: 'Grupo Cirúrgico',
        ativo: true,
        dataCadastro: '2026-01-01T00:00:00Z',
        membrosCount: 1,
        membros: [{ userId: 1, nome: 'Dra. Ana', email: 'ana@hemodinks.com' }],
      }]) });
    }

    if (path === '/api/equipes/') {
      return route.fulfill({ json: [{
        id: 1,
        nome: 'Equipe Azul',
        usuarioLoginId: 99,
        email: 'equipe@hemodinks.com',
        modoIdentificacao: 'Nenhuma',
        ativa: true,
        membros: [{ userId: 1, nome: 'Dra. Ana', email: 'ana@hemodinks.com', perfilId: 2, operadorId: 1, operadorAtivo: true, possuiPin: false, precisaTrocarPin: false }],
      }] });
    }

    if (path === '/api/grupos-medicos/medicos') {
      return route.fulfill({ json: [{ id: user.id, nome: user.nome, email: user.email }] });
    }

    if (path === '/api/cbhpm/') {
      return route.fulfill({ json: paged([cbhpmItem]) });
    }

    if (path === '/api/events/medical-users') {
      return route.fulfill({ json: [{ id: user.id, nome: user.nome }] });
    }

    if (path === '/api/events/notification-recipients') {
      return route.fulfill({
        json: {
          canNotifyAllAllowedRecipients: true,
          allRecipientsLabel: 'Todos os destinatarios disponiveis',
          users: [{
            id: user.id,
            nome: user.nome,
            email: user.email,
            perfilId: user.perfilId,
            perfilNome: user.perfilNome,
          }],
          groups: [],
        },
      });
    }

    if (path === '/api/events/') {
      if (method === 'POST') {
        const payload = request.postDataJSON() as Payload;
        const createdEvent = buildAgendaEventFromPayload(31, payload);
        state.createdEventPayload = payload;
        state.events = [createdEvent, ...state.events];

        return route.fulfill({ json: createdEvent });
      }

      return route.fulfill({ json: state.events });
    }

    const eventMatch = path.match(/^\/api\/events\/(\d+)$/);
    if (eventMatch && method === 'PUT') {
      const id = Number(eventMatch[1]);
      const payload = request.postDataJSON() as Payload;
      const updatedEvent = buildAgendaEventFromPayload(id, payload);
      state.events = state.events.map((item) => (item.id === id ? updatedEvent : item));

      return route.fulfill({ json: updatedEvent });
    }

    if (path.match(/^\/api\/events\/(\d+)\/complete$/) && method === 'POST') {
      return route.fulfill({ status: 204, body: '' });
    }

    return route.fulfill({ json: {} });
  });

  return state;
}

test.beforeEach(async ({ context }, testInfo) => {
  if (!testInfo.project.name.startsWith('responsive-')) return;
  // Fail closed if a local environment points a mock-only test at a real service.
  await context.route('**/*', async route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === 'http://127.0.0.1:5175' || origin === 'http://localhost:5000') return route.fallback();
    await route.abort('blockedbyclient');
    expect(origin, 'A matriz responsiva permite somente serviços locais simulados').toBe('http://localhost:5000');
  });
});

registerAuthRateLimitCases({ setup: mockApi, login: loginViaUi, session });
registerMfaLoginCases({ setup: mockApi, login: loginViaUi });
registerBillingHistoryDeleteCases({ setup: page => mockApi(page, superAdminSession, { billingAmount: 'R$ 125,45' }),
  login: (page, path) => loginViaUi(page, path, superAdminSession) });
registerTenantIsolationCases({ mockApi: page => mockApi(page, superAdminSession),
  login: (page, path) => loginViaUi(page, path, superAdminSession), user: superAdminSession.user, patient: paciente });
registerPasswordPolicyCases({ setup: mockApi, login: loginViaUi, session });
registerSecurityObservationCases({ setup: mockApi, login: loginViaUi, session });
registerSettingsLayoutCases({ setup: mockApi, login: loginViaUi });
registerLoginRecoveryLayoutCases({ setup: mockApi });
registerSupportLayoutCases({ setup: mockApi, login: loginViaUi });
registerActiveSessionsCases({ setup: mockApi, login: loginViaUi, session });
registerSensitiveIdentityCases({ setup: mockApi, login: loginViaUi, session });
registerPatientFormTests({ setup: mockApi, login: loginViaUi });
registerSurgeryTypeCases({ mockApi, loginViaUi });
registerCalculatorCases({ mockApi, loginViaUi });
registerPatientListTests({ setup: mockApi, login: loginViaUi });
registerFormRouteCases({ setup: mockApi, login: loginViaUi });
registerResponsiveSmokeCases({ setup: mockApi, login: loginViaUi });
registerMobileOverflowCases({ setup: mockApi, login: loginViaUi, session });
registerAccessibilityAuditCases({ setup: mockApi, login: loginViaUi });
registerResponsiveA11yRefinementCases({ setup: mockApi, login: loginViaUi, nonAdminSession: patientSession });

const checklistMedicalSession = { ...session, user: { ...session.user, id: 1, nome: 'Ana Hemodinks', perfilId: 2, perfilNome: 'Medicos' } };
registerReportChecklistCases({ mockApi, loginViaUi, patient: paciente,
  mockMedical: page => mockApi(page, checklistMedicalSession),
  loginMedical: (page, path) => loginViaUi(page, path, checklistMedicalSession),
});

test('accordions de filtros iniciam fechados e abrem por teclado em todas as telas', async ({ page }) => {
  await mockApi(page);
  // Pacientes: botão "Filtros" na barra do topo (aria-expanded) controla o painel.
  await loginViaUi(page, '/pacientes');
  const patientFilters = page.getByRole('button', { name: /^Filtros de pacientes/ });
  const patientPanel = page.getByRole('group', { name: 'Filtros de pacientes e cirurgias' });
  await expect(patientFilters).toHaveAttribute('aria-expanded', 'false');
  await expect(patientPanel).toBeHidden();
  await patientFilters.focus();
  await patientFilters.press('Enter');
  await expect(patientFilters).toHaveAttribute('aria-expanded', 'true');
  await expect(patientPanel).toBeVisible();
  await patientFilters.press('Enter');
  await expect(patientFilters).toHaveAttribute('aria-expanded', 'false');
  await expect(patientPanel).toBeHidden();
  // Faturamento e relatórios: botão "Filtros" na barra controla o painel (antes um <details>).
  for (const [route, name] of [['/faturamento-medico', /^Filtros do faturamento/], ['/relatorios', /^Filtros dos relatórios/]] as const) {
    await loginViaUi(page, route);
    const toggle = page.getByRole('button', { name });
    const panel = page.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await toggle.focus();
    await toggle.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await toggle.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
  }
});

test('listagem paciente sem permissão de gestão oferece somente visualização', async ({ page }) => {
  await mockApi(page, patientSession);
  await loginViaUi(page, '/pacientes', patientSession);
  await expect(page.getByRole('button', { name: 'Visualizar Paciente Hemodinks', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Novo paciente|Editar Paciente|Inativar Paciente|Reativar Paciente)/ })).toHaveCount(0);
});

async function expectNoGlobalHorizontalOverflow(page: Page) {
  await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).resolves.toBe(true);
}

async function expectTableRowVisible(page: Page, tableSelector: string, rowText: string, loadingText: string) {
  await expect(page.getByText(loadingText)).toHaveCount(0);
  await expect(page.locator(`${tableSelector} tbody tr`, { hasText: rowText }).first()).toBeVisible();
}

async function captureRouteScreenshot(page: Page, testInfo: TestInfo, route: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 860 : 900 });
  await loginViaUi(page, route);
  if (route === '/relatorios') {
    await expect(page.getByText('Consulta analítica')).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath(`${route.replace('/', '') || 'home'}-${width}.png`), fullPage: true });
  await expectNoGlobalHorizontalOverflow(page);
}

async function captureCurrentScreenshot(page: Page, testInfo: TestInfo, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 860 : 900 });
  await page.screenshot({ path: testInfo.outputPath(`${name}-${width}.png`), fullPage: true });
  await expectNoGlobalHorizontalOverflow(page);
}

test('conflito temporário de sessão ao carregar grupos não encerra o dashboard', async ({ page }) => {
  await mockApi(page);
  let logoutCalls = 0;
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/session/sair') logoutCalls++; });
  await page.route(url => /\/api\/grupos-medicos\/?$/.test(url.pathname), route =>
    route.fulfill({ status: 503, json: { code: 'session_validation_busy' }, headers: { 'Retry-After': '1', 'Cache-Control': 'no-store' } }));
  const failedGroups = page.waitForResponse(response => /\/api\/grupos-medicos\/?$/.test(new URL(response.url()).pathname)
    && response.status() === 503);
  await loginViaUi(page, '/dashboard');
  await failedGroups;
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  expect(logoutCalls).toBe(0);
});

test('faz login pelo formulario e abre o dashboard', async ({ page }) => {
  const apiState = await mockApi(page);

  await page.goto('/');
  await page.getByLabel('Email').fill('gmarcone@gmail.com');
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: /entrar/i }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  expect(apiState.loginPayload).toMatchObject({
    email: 'gmarcone@gmail.com',
    senha: LOGIN_PASSWORD,
  });
});

test('exige aceite versionado uma única vez e mantém o acesso após novo login', async ({ page }) => {
  const apiState = await mockApi(page, session, { legalAcceptanceRequired: true });

  await loginViaUi(page);
  await expect(page.getByRole('heading', { name: 'Documentos jurídicos atualizados' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aceitar e continuar' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Ler os Termos de Uso' }).click();
  await expect(page).toHaveURL(/\/termos-de-uso$/);
  await expect(page.getByRole('heading', { name: 'Termos de Uso', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Aceite dos documentos' })).toBeVisible();
  const acceptanceCheckbox = page.getByRole('checkbox', { name: 'Li e estou ciente dos Termos de Uso e do Aviso de Privacidade do HemoDinks.' });
  await expect(acceptanceCheckbox).toBeEnabled();
  await acceptanceCheckbox.focus();
  await page.keyboard.press('Space');
  await expect(acceptanceCheckbox).toBeChecked();
  await page.getByRole('button', { name: 'Aceitar e continuar' }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  expect(apiState.legalAcceptancePayload).toEqual({
    termsOfUseVersion: '1.1',
    privacyNoticeVersion: '1.2',
  });

  await page.getByRole('button', { name: 'Menu do usuário', exact: true }).click();
  const logout = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/sair');
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  expect((await logout).status()).toBe(204);
  expect(apiState.authenticated).toBe(false);
  await loginViaUi(page);

  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Documentos jurídicos atualizados' })).toHaveCount(0);
});

test('navega pelos fluxos principais autenticados', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/dashboard');
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^pacientes/i })).toBeVisible();

  // Administrador: "Pacientes - Cirurgias" abre o accordion (Cadastro de Pacientes, Auditoria).
  await page.getByRole('button', { name: /^pacientes/i }).click();
  await page.getByRole('button', { name: /^Cadastro de Pacientes/ }).click();
  await expect(page).toHaveURL(/\/pacientes$/);
  await expect(page.getByRole('heading', { name: 'Pacientes' })).toBeVisible();
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

  await page.getByLabel('Menu da clínica').getByRole('button', { name: /agenda/i }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await expect(page.getByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeVisible();
  const openNewEventButton = page.locator('.agenda-tools').getByRole('button', { name: 'Novo evento' });
  await expect(openNewEventButton).toBeVisible();
  await openNewEventButton.click();
  await expect(page.getByRole('heading', { name: 'Novo evento', level: 2 })).toBeVisible();
});

test('abre o módulo de tutoriais interativos e carrega o vídeo de Relatórios', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/dashboard');

  await page.getByLabel('Menu da clínica').getByRole('button', { name: 'Tutoriais interativos' }).click();
  await expect(page).toHaveURL(/\/tutoriais-interativos$/);
  await expect(page.getByRole('heading', { name: 'Tutoriais interativos', level: 2 })).toBeVisible();
  await expect(page.getByText('12', { exact: true })).toBeVisible();
  await expect(page.locator('.tutorial-gallery-card')).toHaveCount(12);
  // Um único player na página; a galeria só troca o vídeo em destaque.
  await expect(page.locator('video')).toHaveCount(1);

  await page.getByRole('group', { name: 'Filtrar tutoriais por categoria' }).getByRole('button', { name: 'Faturamento' }).click();
  await expect(page.locator('.tutorial-gallery-card')).toHaveCount(3);
  await page.getByRole('button', { name: /Relatórios — consulta analítica/ }).click();
  await expect(page).toHaveURL(/\/tutoriais-interativos\?tutorial=relatorios$/);
  await expect(page.getByRole('heading', { name: 'Relatórios — consulta analítica', level: 3 })).toBeVisible();

  const video = page.getByLabel('Tutorial: Relatórios — consulta analítica');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('poster', '/tutorials/reports/poster.webp');
  await expect(video.locator('source[type="video/webm"]')).toHaveCount(0);
  await expect(video.locator('source[type="video/mp4"]')).toHaveAttribute('src', '/tutorials/reports/tutorial-relatorios-narrado.mp4');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.duration)).toBeGreaterThan(80);
  await page.getByLabel('Velocidade do vídeo e da narração').selectOption('1.5');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => ({
    playbackRate: element.playbackRate,
    defaultPlaybackRate: element.defaultPlaybackRate,
  }))).toEqual({ playbackRate: 1.5, defaultPlaybackRate: 1.5 });
  await expectNoGlobalHorizontalOverflow(page);

  await page.setViewportSize({ width: 390, height: 860 });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tutoriais interativos', level: 2 })).toBeVisible();
  await expect(page.getByLabel('Tutorial: Relatórios — consulta analítica')).toBeVisible();
  await expectNoGlobalHorizontalOverflow(page);
});

test('pratica no sistema o tour do tutorial escolhido na biblioteca', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/tutoriais-interativos?tutorial=relatorios');

  await page.getByRole('button', { name: 'Praticar no sistema: Relatórios — consulta analítica' }).click();
  await expect(page).toHaveURL(/\/relatorios$/);
  await expect(page.locator('.tutorial-runtime-state')).toHaveAttribute('data-tutorial-id', 'reports-analytics');
});

test('todos os tutoriais registrados possuem configuração e alvos estáveis', async ({ page }) => {
  test.slow();
  await mockApi(page, superAdminSession);
  expect(Object.keys(TUTORIALS)).toHaveLength(12);
  for (const tutorial of Object.values(TUTORIALS)) {
    expect(tutorial.steps.length).toBeGreaterThanOrEqual(3);
    expect(tutorial.steps.every((step) => step.target.startsWith('[data-tour="'))).toBe(true);
    if (tutorial.view === 'login') {
      await page.goto('/');
    } else {
      const route = Object.entries({ dashboard: '/dashboard', users: '/usuarios', patients: '/pacientes', billing: '/faturamento-medico', reports: '/relatorios', clinics: '/clinicas', agenda: '/agenda' })
        .find(([view]) => view === tutorial.view)?.[1];
      expect(route).toBeTruthy();
      await loginViaUi(page, route!, superAdminSession);
    }
    await expect(page.locator(tutorial.steps[0].target)).toHaveCount(1);
  }
});

test('exibe o fluxo contextual correspondente para o SuperAdministrador', async ({ page }) => {
  test.slow();
  await mockApi(page, superAdminSession);
  const routes = [
    ['/dashboard', 'Painel inicial'],
    ['/usuarios', 'Usuários'],
    ['/pacientes', 'Pacientes - Cirurgias'],
    ['/faturamento-medico', 'Faturamento médico'],
    ['/historico-faturamento', 'Histórico'],
    ['/relatorios', 'Relatórios'],
    ['/tutoriais-interativos', 'Tutoriais interativos'],
    ['/grupos-medicos', 'Grupos médicos'],
    ['/agenda', 'Agenda e notificações'],
    ['/opcoes', 'Opções'],
    ['/clinicas', 'Clínicas'],
  ] as const;

  for (const [route, title] of routes) {
    await loginViaUi(page, route, superAdminSession);
    await expect(page).toHaveURL(new RegExp(`${route.replaceAll('/', '\\/')}$`));

    const help = page.getByRole('complementary', { name: 'Ajuda contextual' });
    await help.getByRole('button', { name: new RegExp(`Abrir ajuda de ${title}`, 'i') }).click();
    await expect(help.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(help.locator('.contextual-flow-item').first().getByRole('button')).toHaveAttribute('aria-expanded', 'true');
    await expectNoGlobalHorizontalOverflow(page);
    await help.getByRole('button', { name: 'Fechar ajuda da tela' }).click();
  }
});

test('clínica legada: administrador cadastra CNPJ e o alerta permanente desaparece', async ({ page }) => {
  await mockApi(page, session, { clinicCnpj: null });
  await loginViaUi(page, '/dashboard');

  const warning = page.getByRole('status').filter({ hasText: 'Cadastro da clínica incompleto' });
  await expect(warning).toBeVisible();
  const [warningBox, copyBox, actionBox] = await Promise.all([
    warning.boundingBox(),
    warning.locator('.clinic-cnpj-warning-copy').boundingBox(),
    warning.getByRole('button', { name: 'Atualizar clínica' }).boundingBox(),
  ]);
  expect(warningBox).not.toBeNull();
  expect(copyBox).not.toBeNull();
  expect(actionBox).not.toBeNull();
  expect(actionBox!.width).toBeLessThan(180);
  expect(copyBox!.width).toBeGreaterThan(actionBox!.width);
  await warning.getByRole('button', { name: 'Atualizar clínica' }).click();

  await expect(page).toHaveURL(/\/clinicas\?editar=1$/);
  const cnpj = page.getByRole('textbox', { name: 'CNPJ' });
  await expect(cnpj).toBeVisible();
  await expect(cnpj).toHaveAttribute('required', '');

  await cnpj.fill('11.222.333/0001-82');
  await page.evaluate(() => {
    document.body.style.minHeight = '3000px';
    window.scrollTo(0, 1800);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Salvar clínica' }).click();
  const fieldValidation = page.locator('#clinic-cnpj-error');
  await expect(fieldValidation).toBeVisible();
  await expect(cnpj).toBeFocused();
  await expect.poll(() => fieldValidation.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
  })).toBe(true);

  await cnpj.fill('11.222.333/0001-81');
  await page.evaluate(() => window.scrollTo(0, 1800));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Salvar clínica' }).click();
  const successToast = page.getByRole('status').filter({ hasText: 'Clínica atualizada com sucesso.' });
  await expect(successToast).toBeVisible();
  await expect(successToast).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(warning).toHaveCount(0);
});

test('navegação pelo menu posiciona a nova tela no topo da aplicação', async ({ page }) => {
  await mockApi(page, session);
  await loginViaUi(page, '/dashboard');
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();

  await page.evaluate(() => {
    document.body.style.minHeight = '3000px';
    window.scrollTo(0, 1800);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.evaluate(() => {
    // Administrador: abre o accordion e escolhe "Cadastro de Pacientes".
    document.querySelector<HTMLButtonElement>('.side-nav-patients-group .side-nav-billing-toggle')?.click();
    document.querySelector<HTMLButtonElement>('.side-nav-patients-group .side-nav-billing-subitem')?.click();
  });
  await expect(page).toHaveURL(/\/pacientes$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('consulta o histórico de faturamento por ano e mês', async ({ page }) => {
  await mockApi(page, superAdminSession, { billingAmount: 'R$ 125,45' });
  await loginViaUi(page, '/historico-faturamento', superAdminSession);

  await expect(page).toHaveURL(/\/historico-faturamento$/);
  await expect(page.getByRole('heading', { name: 'Histórico', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Comparativo trimestral de faturamento' })).toBeVisible();

  const yearButton = page.getByRole('button', { name: /2026 1 cirurgia/i });
  await expect(yearButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: /^Janeiro 0 cirurgias/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Dezembro 0 cirurgias/i })).toBeVisible();

  const juneButton = page.getByRole('button', { name: /^Junho 1 cirurgia/i });
  await expect(juneButton.locator('..')).toHaveClass(/is-highest/);
  await expect(page.getByRole('button', { name: /^Abril 0 cirurgias/i }).locator('..')).toHaveClass(/is-neutral/);
  await juneButton.click();
  await expect(juneButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('heading', { name: 'Total faturado em Junho' })).toBeVisible();
  const patientCell = page.getByRole('cell').filter({ has: page.getByText('Paciente Hemodinks', { exact: true }) });
  await expect(patientCell).toBeVisible();
  await expect(patientCell.getByText('Eletiva', { exact: true })).toBeVisible();
  await expect(patientCell.getByText('Particular', { exact: true })).toBeVisible();

  const mayButton = page.getByRole('button', { name: /^Maio 0 cirurgias/i });
  await mayButton.click();
  await expect(mayButton).toHaveAttribute('aria-expanded', 'true');
  await expect(juneButton).toHaveAttribute('aria-expanded', 'false');

  await page.getByRole('tab', { name: 'Gráficos' }).click();
  await expect(page.getByRole('heading', { name: 'Faturamento por mês' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Participação dos trimestres no faturamento de 2026/i })).toBeVisible();
  await expect(page.getByRole('region', { name: /Indicadores de faturamento de 2026/i })).toContainText('Faturamento anual');
  await expect(page.getByRole('region', { name: /Indicadores de faturamento de 2026/i })).toContainText('Melhor mês');

  const juneBar = page.getByLabel(/Junho de 2026, 2º trimestre/i);
  await juneBar.hover();
  await expect(juneBar.getByRole('tooltip')).toContainText('Junho de 2026');
  await expect(juneBar.getByRole('tooltip')).toContainText('2º trimestre');

  // Participação por trimestre: barra 100% empilhada; a legenda seleciona e o total mostra o trimestre ativo.
  const secondQuarterLegend = page.getByRole('button', { name: /Consultar 2º trimestre de 2026/i });
  await secondQuarterLegend.hover();
  await expect(page.locator('.billing-history-share-total')).toContainText('2º trimestre');
  await secondQuarterLegend.click();
  await expect(secondQuarterLegend).toHaveAttribute('aria-pressed', 'true');
  await expect(juneBar).toHaveClass(/is-active/);
  await expect(page.getByLabel(/Janeiro de 2026, 1º trimestre/i)).toHaveClass(/is-muted/);

  const fourthQuarterLegend = page.getByRole('button', { name: /Consultar 4º trimestre de 2026/i });
  await expect(fourthQuarterLegend).toBeDisabled();
  await expect(fourthQuarterLegend.locator('..')).toHaveClass(/is-zero/);

  const barChart = page.getByRole('group', { name: /Gráfico de barras do faturamento mensal de 2026/i });
  const octoberBar = page.getByLabel(/Outubro de 2026, 4º trimestre/i);
  await octoberBar.focus();
  await expect(octoberBar.getByRole('tooltip')).toBeVisible();
  const chartDimensions = await barChart.evaluate((element) => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }));
  expect(chartDimensions.scrollWidth).toBeLessThanOrEqual(chartDimensions.clientWidth);
  await expectNoGlobalHorizontalOverflow(page);

  for (const width of [1440, 1280, 1024, 820, 390, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await expectNoGlobalHorizontalOverflow(page);
    const dimensions = await barChart.evaluate((element) => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }));
    expect(dimensions.scrollWidth, `Gráfico sem overflow em ${width}px`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
  const augustBar = page.getByLabel(/Agosto de 2026, 3º trimestre/i);
  await augustBar.focus();
  await expect(augustBar.getByRole('tooltip')).toBeVisible();
  const mobileChartDimensions = await barChart.evaluate((element) => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }));
  expect(mobileChartDimensions.scrollWidth).toBeLessThanOrEqual(mobileChartDimensions.clientWidth);
});

test('mantem telas criticas sem overflow horizontal no mobile', async ({ page }) => {
  await mockApi(page);

  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 860 });

    await loginViaUi(page, '/agenda');
    await expect(page.getByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeVisible();
    if (width <= 520) {
      await expect(page.getByRole('group', { name: 'Navegação diária' })).toBeVisible();
      await expect(page.getByLabel('Data da agenda')).toBeVisible();
      await expect(page.locator('.agenda-calendar')).toBeHidden();
    } else {
      await expect(page.locator('.agenda-calendar')).toBeVisible();
    }
    await expectNoGlobalHorizontalOverflow(page);

    await loginViaUi(page, '/pacientes');
    await expect(page.getByRole('heading', { name: 'Pacientes' })).toBeVisible();
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
    await expectNoGlobalHorizontalOverflow(page);
  }
});

test('cadastra e edita usuario usando o formulario real', async ({ page }) => {
  const apiState = await mockApi(page);
  await loginViaUi(page, '/usuarios');
  await expect(page.getByText('Ana Hemodinks')).toBeVisible();

  await page.getByRole('button', { name: 'Novo usuário' }).click();
  await expect(page.getByRole('heading', { name: 'Novo usuário' })).toBeVisible();
  await page.getByLabel('Nome completo').fill('Usuario E2E');
  await page.getByLabel('Email').fill('usuario.e2e@hemodinks.com');
  await page.getByLabel('Telefone').fill('81999999999');
  await page.locator('#user-birth-date').fill('10/05/1990');
  await page.getByRole('combobox', { name: /^Perfil/ }).selectOption('1');
  await page.getByRole('button', { name: 'Cadastrar usuário' }).click();

  await expect(page.getByText(/Usuário cadastrado/)).toBeVisible();
  await expect(page.getByText('Usuario E2E')).toBeVisible();
  expect(apiState.createdUserPayload).toMatchObject({
    nome: 'Usuario E2E',
    email: 'usuario.e2e@hemodinks.com',
    telefone: '+5581999999999',
    cpf: null,
    perfilId: 1,
  });

  await page.locator('tr', { hasText: 'Usuario E2E' }).getByTitle('Editar').click();
  await expect(page.getByRole('heading', { name: 'Editar usuário' })).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue('usuario.e2e@hemodinks.com');
  await page.getByLabel('Nome completo').fill('Usuario Editado');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();

  await expect(page.getByText('Usuário atualizado.')).toBeVisible();
  await expectTableRowVisible(page, '.users-table', 'Usuario Editado', 'Carregando usuários...');
  expect(apiState.updatedUserPayload).toMatchObject({
    nome: 'Usuario Editado',
    email: 'usuario.e2e@hemodinks.com',
  });
});

test('cadastra e edita paciente usando o fluxo real do formulario', async ({ page }) => {
  const apiState = await mockApi(page);
  await loginViaUi(page, '/pacientes');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

  await page.getByRole('button', { name: 'Novo paciente' }).click();
  await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
  await page.getByLabel('Paciente', { exact: true }).fill('Paciente Novo');
  await page.getByRole('combobox', { name: 'Hospital', exact: true }).fill('Santa Clara - Mater Dei');
  await page.getByRole('combobox', { name: 'Cirurgião', exact: true }).fill(user.nome);
  await page.getByRole('combobox', { name: 'Convênio', exact: true }).fill('Particular');

  await page.getByRole('button', { name: 'Adicionar procedimento' }).click();
  await expect(page.getByRole('heading', { name: 'Selecionar procedimento' })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByText('10101012')).toBeVisible();

  await page.getByRole('button', { name: 'Cadastrar paciente' }).click();
  await expect(page.getByText(/Paciente cadastrado/)).toBeVisible();
  await expect(page.getByText('Paciente Novo')).toBeVisible();
  expect(apiState.createdPacientePayload).toMatchObject({
    nomePaciente: 'Paciente Novo',
    cpf: '',
    telefone: '',
    hospitalId: 1,
    medicoUserId: 1,
    convenioId: 7,
    procedimento: 'Consulta',
  });

  await page.locator('tr', { hasText: 'Paciente Novo' }).getByTitle('Editar').click();
  await expect(page.getByRole('heading', { name: 'Editar paciente' })).toBeVisible();
  await page.getByLabel('Paciente', { exact: true }).fill('Paciente Editado');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Paciente atualizado.')).toBeVisible();
  await expectTableRowVisible(page, '.patients-table', 'Paciente Editado', 'Carregando pacientes...');
  expect(apiState.updatedPacientePayload).toMatchObject({
    nomePaciente: 'Paciente Editado',
    cpf: '',
    procedimento: 'Consulta',
  });
});

test('cadastra evento na agenda', async ({ page }) => {
  const apiState = await mockApi(page);
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  await loginViaUi(page, '/agenda');
  await expect(page.getByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeVisible();
  await page.locator('.agenda-tools').getByRole('button', { name: 'Novo evento' }).click();
  await expect(page.getByRole('heading', { name: 'Novo evento', level: 2 })).toBeVisible();
  await page.getByLabel('Título').fill('Evento E2E');
  await page.getByLabel('Descrição').fill('Validação automatizada da agenda');
  await page.getByLabel('Início').fill(toDateInputValue(start));
  await page.getByLabel('Hora').first().fill(toTimeInputValue(start));
  await page.getByLabel('Término').fill(toDateInputValue(end));
  await page.getByLabel('Hora').nth(1).fill(toTimeInputValue(end));
  await page.getByRole('button', { name: 'Criar evento' }).click();

  await expect(page.getByText('Evento cadastrado.')).toBeVisible();
  await expect(page.locator('.agenda-event-list').getByText('Evento E2E', { exact: true })).toBeVisible();
  expect(apiState.createdEventPayload).toMatchObject({
    title: 'Evento E2E',
    description: 'Validação automatizada da agenda',
    notifyUser: true,
  });
});

test('exporta pacientes em planilha e PDF', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/pacientes');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

  const xlsxDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  await page.getByRole('button', { name: 'Exportar Planilha' }).click();
  const xlsxDownload = await xlsxDownloadPromise;
  expect(xlsxDownload.suggestedFilename()).toMatch(/^pacientes-hemodinks-\d{4}-\d{2}-\d{2}\.xlsx$/);

  const pdfDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  await page.getByRole('button', { name: 'Exportar PDF' }).click();
  const pdfDownload = await pdfDownloadPromise;
  expect(pdfDownload.suggestedFilename()).toMatch(/^pacientes-hemodinks-\d{4}-\d{2}-\d{2}\.pdf$/);
});

test('consulta e exporta relatórios com filtros múltiplos', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await expect(page).toHaveURL(/\/relatorios$/);
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
  await page.getByRole('button', { name: /^Filtros dos relatórios/ }).click();
  // No celular o grupo "Equipe" começa recolhido: abre pelo título (no desktop o título não é botão).
  const teamGroup = page.getByRole('button', { name: 'Equipe', exact: true });
  if (await teamGroup.count() && await teamGroup.getAttribute('aria-expanded') === 'false') await teamGroup.click();

  await page.getByRole('textbox', { name: 'Cirurgias Consolidadas - inicial', exact: true }).fill('01/06/2026');
  const doctorsFilter = page.getByRole('combobox', { name: 'Médicos', exact: true });
  await doctorsFilter.fill('Dra. Ana');
  await doctorsFilter.press('Enter');
  const teamsFilter = page.getByRole('combobox', { name: 'Equipes', exact: true });
  await teamsFilter.fill('Equipe Azul');
  await teamsFilter.press('Enter');
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect(page.getByText('1 cirurgia encontrada')).toBeVisible();

  const xlsxDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  await page.getByRole('button', { name: 'Exportar Planilha' }).click();
  expect((await xlsxDownloadPromise).suggestedFilename()).toMatch(/^relatorios-hemodinks-\d{4}-\d{2}-\d{2}\.xlsx$/);

  const pdfDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  await page.getByRole('button', { name: 'Exportar PDF' }).click();
  expect((await pdfDownloadPromise).suggestedFilename()).toMatch(/^relatorios-hemodinks-\d{4}-\d{2}-\d{2}\.pdf$/);
});

test('bloqueia rota de usuarios para perfil paciente', async ({ page }) => {
  await mockApi(page, patientSession);
  await loginViaUi(page, '/usuarios', patientSession);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^usuários/i })).toHaveCount(0);
});

test('protege relatórios com a autorização provisória do faturamento', async ({ page }) => {
  await mockApi(page, patientSession);
  await loginViaUi(page, '/relatorios', patientSession);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByLabel('Menu da clínica').getByRole('button', { name: 'Relatórios' })).toHaveCount(0);
});

test('nao apresenta violacoes serias de acessibilidade nas rotas principais', async ({ page }) => {
  await mockApi(page);

  for (const route of ['/dashboard', '/usuarios', '/pacientes', '/relatorios', '/agenda']) {
    await loginViaUi(page, route);
    await expect(page.locator('main, .app-shell, .login-shell').first()).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const blockingViolations = results.violations.filter((violation) => (
      violation.impact === 'serious' || violation.impact === 'critical'
    ));

    expect(blockingViolations, `${route}: ${blockingViolations.map((item) => item.id).join(', ')}`).toEqual([]);
  }
});

test('gera evidencias visuais desktop e mobile das telas principais', async ({ page }, testInfo) => {
  test.slow();
  await mockApi(page);

  for (const width of [390, 1440]) {
    await captureRouteScreenshot(page, testInfo, '/dashboard', width);
    await captureRouteScreenshot(page, testInfo, '/usuarios', width);
    await captureRouteScreenshot(page, testInfo, '/pacientes', width);
    await captureRouteScreenshot(page, testInfo, '/relatorios', width);
    await captureRouteScreenshot(page, testInfo, '/agenda', width);

    await loginViaUi(page, '/usuarios');
    await page.getByRole('button', { name: 'Novo usuário' }).click();
    await expect(page.getByRole('heading', { name: 'Novo usuário' })).toBeVisible();
    await captureCurrentScreenshot(page, testInfo, 'usuarios-formulario', width);

    await loginViaUi(page, '/pacientes');
    await page.getByRole('button', { name: 'Novo paciente' }).click();
    await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
    await captureCurrentScreenshot(page, testInfo, 'pacientes-formulario', width);
  }
});

async function openReportsTutorial(page: Page) {
  await expect(page.locator('[data-tour="reports-overview"]')).toBeVisible();
  const helpButton = page.getByRole('complementary', { name: 'Ajuda contextual' })
    .getByRole('button', { name: /abrir ajuda de relatórios/i });
  await expect(helpButton).toBeVisible();
  await helpButton.click();
  const startButton = page.getByRole('button', { name: /iniciar missão: dominar os relatórios|reiniciar missão: dominar os relatórios/i });
  await expect(startButton).toBeVisible();
  await startButton.click();
  await expect(page.locator('.tutorial-mission-popover')).toBeVisible();
}

test('privacidade: oferece escolha real, persiste categorias e controla análise opcional', async ({ page }) => {
  await mockApi(page);
  let analyticsModuleRequests = 0;
  await page.route('**/newRelic*', async (route) => {
    analyticsModuleRequests += 1;
    await route.continue();
  });

  await page.goto('/');
  const banner = page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' });
  await expect(banner).toBeVisible();
  await expect.poll(() => analyticsModuleRequests).toBe(0);

  const configureButton = banner.getByRole('button', { name: 'Configurar' });
  await configureButton.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('checkbox', { name: /Preferências/ })).not.toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /Análise/ })).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(configureButton).toBeFocused();

  await banner.getByRole('button', { name: 'Aceitar opcionais' }).click();
  await expect(banner).toHaveCount(0);
  await expect.poll(() => analyticsModuleRequests).toBe(1);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')))
    .toMatchObject({ necessary: true, version: '1.2', preferences: true, analytics: true });

  await page.getByRole('button', { name: 'Configurar cookies' }).click();
  await dialog.getByRole('checkbox', { name: /Preferências/ }).uncheck();
  await dialog.getByRole('checkbox', { name: /Análise/ }).uncheck();
  await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
  await expect(page).toHaveURL(/\/$/);
  // Revocation may reload the page, which rejects an in-flight evaluate; undefined keeps polling.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')).catch(() => undefined))
    .toMatchObject({ preferences: false, analytics: false });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('hemodinks.theme')).catch(() => undefined)).toBeNull();
});

test('privacidade: sincroniza preferência autenticada com o backend e persiste alterações', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('hemodinks.privacy-consent', JSON.stringify({
      necessary: true,
      version: '1.2',
      updatedAt: '2026-09-03T12:00:00.000Z',
      preferences: false,
      analytics: false,
    }));
  });
  const apiState = await mockApi(page, session, {
    privacyPreference: { preferences: true, analytics: true },
  });
  let analyticsModuleRequests = 0;
  await page.route('**/newRelic*', async (route) => {
    analyticsModuleRequests += 1;
    await route.continue();
  });

  await loginViaUi(page);
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')))
    .toMatchObject({ necessary: true, version: '1.2', preferences: true, analytics: true });
  await expect.poll(() => analyticsModuleRequests).toBe(1);

  await page.getByRole('button', { name: 'Configurar cookies' }).click();
  const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
  await dialog.getByRole('checkbox', { name: /Preferências/ }).uncheck();
  await dialog.getByRole('checkbox', { name: /Análise/ }).uncheck();
  await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();

  await expect.poll(() => apiState.privacyPreferencePayload).toEqual({
    documentVersion: '1.2',
    preferencesEnabled: false,
    analyticsEnabled: false,
  });
  // Revocation may reload the page, which rejects an in-flight evaluate; undefined keeps polling.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')).catch(() => undefined))
    .toMatchObject({ preferences: false, analytics: false });
});

test('privacidade: mantém escolha personalizada no reload e pede nova decisão após mudança de versão', async ({ page }) => {
  await mockApi(page);
  let analyticsModuleRequests = 0;
  await page.route('**/newRelic*', async (route) => {
    analyticsModuleRequests += 1;
    await route.continue();
  });

  await page.goto('/');
  await page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })
    .getByRole('button', { name: 'Configurar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
  await dialog.getByRole('checkbox', { name: /Preferências/ }).check();
  await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
  await expect.poll(() => analyticsModuleRequests).toBe(0);

  await page.reload();
  await expect(page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Configurar cookies' }).click();
  await expect(dialog.getByRole('checkbox', { name: /Preferências/ })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /Análise/ })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Aceitar opcionais' }).click();
  await expect.poll(() => analyticsModuleRequests).toBe(1);

  await page.evaluate(() => {
    const record = JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}');
    localStorage.setItem('hemodinks.privacy-consent', JSON.stringify({ ...record, version: '1.1' }));
  });
  await page.reload();
  await expect(page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })).toBeVisible();
});

test('privacidade: aviso e preferências citam só as ferramentas em uso', async ({ page }) => {
  await mockApi(page);
  await page.goto('/politica-de-privacidade');
  const notice = page.locator('.legal-document');
  await expect(notice).toContainText('New Relic');
  await expect(notice).not.toContainText(/sentry|opentelemetry/i);
  await loginViaUi(page);
  await page.getByRole('button', { name: 'Configurar cookies' }).click();
  const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
  await expect(dialog).toContainText('New Relic');
  await expect(dialog).not.toContainText(/sentry|opentelemetry/i);
});

test('privacidade: modal permanece acessível e contido em desktop, notebook, tablet e smartphone', async ({ page }) => {
  await mockApi(page);

  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('hemodinks.privacy-consent'));
    await page.reload();
    await page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })
      .getByRole('button', { name: 'Configurar', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
    await expect(dialog).toBeVisible();
    const saveButton = dialog.getByRole('button', { name: 'Salvar preferências' });
    await saveButton.scrollIntoViewIfNeeded();
    await expect(saveButton).toBeVisible();

    const bounds = await dialog.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
});

test('privacidade: rejeitar opcionais mantém login e links no rodapé autenticado', async ({ page }) => {
  await mockApi(page);
  await page.goto('/');
  await page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })
    .getByRole('button', { name: 'Rejeitar opcionais' }).click();

  await page.getByLabel('Email').fill('gmarcone@gmail.com');
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: /entrar/i }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  const footer = page.getByRole('contentinfo', { name: 'Links legais' });
  await expect(footer.getByRole('link', { name: 'Termos de Uso' })).toBeVisible();
  await expect(footer.getByRole('link', { name: 'Política de Privacidade' })).toBeVisible();
  await expect(footer.getByRole('button', { name: 'Configurar cookies' })).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('hemodinks.session'), sessionStorage.getItem('hemodinks.session')])).toEqual([null, null]);
});

test('privacidade: páginas jurídicas são públicas e responsivas', async ({ page }) => {
  let applicationApiRequests = 0;
  let restorationRequests = 0;
  let warmupRequests = 0;
  await page.route('**/api/**', async (route) => {
    if (new URL(route.request().url()).pathname === '/api/warmup') warmupRequests += 1;
    else if (new URL(route.request().url()).pathname === '/api/session/restaurar') {
      restorationRequests++;
      return route.fulfill({ status: 401, json: {} });
    } else applicationApiRequests += 1;
    await route.abort();
  });
  await page.setViewportSize({ width: 390, height: 844 });

  for (const [path, title, version] of [
    ['/termos-de-uso', 'Termos de Uso', 'Versão: 1.1'],
    ['/politica-de-privacidade', 'Aviso de Privacidade do HemoDinks', 'Versão: 1.2'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
    await expect(page.locator('.legal-document-meta')).toContainText(version);
    const acceptance = page.getByRole('region', { name: 'Aceite dos documentos' });
    await expect(acceptance).toHaveCount(1);
    const legalDocument = page.locator('.legal-document');
    await legalDocument.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(acceptance).toBeVisible();
    const acknowledgement = acceptance.getByRole('checkbox', { name: /Li e estou ciente/ });
    const continueButton = acceptance.getByRole('button', { name: 'Aceitar e continuar' });
    await expect(acknowledgement).toBeVisible();
    await expect(acknowledgement).toBeDisabled();
    await expect(continueButton).toBeVisible();
    await expect(continueButton).toBeDisabled();
    const [acceptanceBox, bannerBox] = await Promise.all([
      acceptance.boundingBox(),
      page.locator('.cookie-banner').boundingBox(),
    ]);
    expect(acceptanceBox).not.toBeNull();
    expect(bannerBox).not.toBeNull();
    expect(acceptanceBox!.y + acceptanceBox!.height).toBeLessThanOrEqual(bannerBox!.y);
    await expectNoGlobalHorizontalOverflow(page);
  }
  expect(applicationApiRequests).toBe(0);
  expect(restorationRequests).toBe(2);
  expect(warmupRequests).toBe(1);
});

async function expectActiveTourTarget(page: Page, target: string) {
  await expect(page.locator(`[data-tour="${target}"]`)).toHaveClass(/driver-active-element/);
}

test('tutorial de relatórios usa somente alvos data-tour existentes e conclui após as ações', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

  for (const target of [
    'reports-overview',
    'reports-filters',
    'reports-period',
    'reports-combined-filters',
    'reports-apply',
    'reports-summary',
    'reports-results',
  ]) {
    await expect(page.locator(`[data-tour="${target}"]`)).toHaveCount(1);
  }

  await openReportsTutorial(page);
  const mission = page.locator('.tutorial-mission-popover');
  await expect(mission).toContainText('Etapa 1 de 7');
  await expectActiveTourTarget(page, 'reports-overview');
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await expect(mission).toContainText('Etapa 2 de 7');
  await expectActiveTourTarget(page, 'reports-filters');
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await expect(mission).toContainText('Etapa 3 de 7');
  await expectActiveTourTarget(page, 'reports-period');

  await page.waitForTimeout(250);
  await expect(mission).toContainText('Etapa 3 de 7');
  await page.getByRole('textbox', { name: 'Cirurgias Consolidadas - inicial', exact: true }).click();
  await expect(mission).toContainText('Etapa 4 de 7');
  await expectActiveTourTarget(page, 'reports-combined-filters');
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await expect(mission).toContainText('Etapa 5 de 7');
  await expectActiveTourTarget(page, 'reports-apply');
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect(mission).toContainText('Etapa 6 de 7');
  await expectActiveTourTarget(page, 'reports-summary');
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await expect(mission).toContainText('Etapa 7 de 7');
  await expectActiveTourTarget(page, 'reports-results');
  await mission.getByRole('button', { name: 'Concluir tutorial' }).click();
  await expect(page.locator('.tutorial-notice[role="status"]')).toContainText('Missão concluída');

  await page.getByRole('button', { name: 'Fechar mensagem do tutorial' }).click();
  await page.getByRole('complementary', { name: 'Ajuda contextual' }).getByRole('button', { name: /abrir ajuda de relatórios/i }).click();
  await expect(page.getByRole('button', { name: 'Reiniciar Missão: dominar os relatórios' })).toBeVisible();
  await page.getByRole('button', { name: 'Reiniciar Missão: dominar os relatórios' }).click();
  await expect(mission).toContainText('Etapa 1 de 7');
  await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
});

test('tutorial valida MP3, preferência persistente e navegação por teclado', async ({ page }) => {
  await page.addInitScript(() => {
    const speechState = { cancelCount: 0, spoken: [] as Array<{ text: string; lang: string; rate: number }> };
    class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      constructor(text: string) { this.text = text; }
    }
    Object.defineProperty(window, '__tutorialSpeechState', { value: speechState });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel: () => { speechState.cancelCount += 1; },
        pause: () => undefined,
        resume: () => undefined,
        getVoices: () => [{ lang: 'pt-BR', name: 'Voz de teste' }],
        speak: (utterance: MockUtterance) => speechState.spoken.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate }),
      },
    });
  });
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
  await openReportsTutorial(page);

  const mission = page.locator('.tutorial-mission-popover');
  const runtime = page.locator('[data-tutorial-audio-state]');
  const speech = () => page.evaluate(() => (window as typeof window & { __tutorialSpeechState: { cancelCount: number; spoken: Array<{ text: string; lang: string; rate: number }> } }).__tutorialSpeechState);
  await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
  expect((await speech()).spoken).toHaveLength(0);

  const initialCancelCount = (await speech()).cancelCount;
  await mission.getByRole('button', { name: 'Pausar narração' }).click();
  await expect(mission.getByRole('button', { name: 'Continuar narração' })).toHaveAttribute('aria-pressed', 'false');
  await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'paused');
  expect((await speech()).cancelCount).toBeGreaterThanOrEqual(initialCancelCount);
  const spokenBeforeReactivate = (await speech()).spoken.length;
  await mission.getByRole('button', { name: 'Continuar narração' }).click();
  await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
  expect((await speech()).spoken.length).toBe(spokenBeforeReactivate);
  await mission.getByRole('button', { name: 'Repetir narração' }).click();
  await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
  expect((await speech()).spoken.length).toBe(spokenBeforeReactivate);
  await mission.getByRole('button', { name: 'Desativar narração' }).click();
  await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'disabled');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('hemodinks.tutorials.narration-enabled'))).toBe('false');
  await mission.getByRole('button', { name: 'Ativar narração' }).click();
  await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');

  const preference = mission.getByRole('checkbox', { name: 'Não mostrar este tutorial novamente' });
  await preference.check();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('hemodinks.tutorials.hidden'))).toContain('reports-analytics');

  await page.keyboard.press('ArrowRight');
  await expect(mission).toContainText('Etapa 2 de 7');
  await page.keyboard.press('ArrowRight');
  await expect(mission).toContainText('Etapa 3 de 7');
  await page.keyboard.press('ArrowRight');
  await expect(mission).toContainText('Etapa 3 de 7');
  await page.getByRole('textbox', { name: 'Cirurgias Consolidadas - inicial', exact: true }).click();
  await expect(mission).toContainText('Etapa 4 de 7');
  await page.keyboard.press('ArrowLeft');
  await expect(mission).toContainText('Etapa 3 de 7');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.matches('.driver-active-element *, .tutorial-mission-popover *'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(mission).toHaveCount(0);

  await openReportsTutorial(page);
  await expect(mission.getByRole('checkbox', { name: 'Não mostrar este tutorial novamente' })).toBeChecked();
  await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
});

test('tutorial usa Web Speech apenas como fallback quando o MP3 falha', async ({ page }) => {
  await page.route('**/tutorials/audio/**', (route) => route.abort());
  await page.addInitScript(() => {
    const state = { spoken: [] as string[] };
    class MockUtterance { lang = ''; rate = 1; voice = null; constructor(public text: string) {} }
    Object.defineProperty(window, '__tutorialFallbackState', { value: state });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      cancel: () => undefined, pause: () => undefined, resume: () => undefined,
      getVoices: () => [{ lang: 'pt-BR', name: 'Fallback de teste' }],
      speak: (utterance: MockUtterance) => state.spoken.push(utterance.text),
    } });
  });
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await openReportsTutorial(page);
  await expect(page.locator('[data-tutorial-audio-state]')).toHaveAttribute('data-tutorial-audio-state', 'error');
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __tutorialFallbackState: { spoken: string[] } }).__tutorialFallbackState.spoken.length)).toBeGreaterThan(0);
  await page.locator('.tutorial-mission-popover').getByRole('button', { name: 'Sair do tutorial' }).click();
});

test('tutorial respeita prefers-reduced-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
  await openReportsTutorial(page);
  const mission = page.locator('.tutorial-mission-popover');
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await expect(mission).toContainText('Etapa 3 de 7');
  await expect(page.locator('[data-tour="reports-period"]')).toHaveCSS('animation-name', 'none');
  await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
});

test('tutorial permite voltar, repetir narração e sair sem executar ações pelo usuário', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
  await openReportsTutorial(page);

  const mission = page.locator('.tutorial-mission-popover');
  await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
  await expect(mission).toContainText('Etapa 2 de 7');
  await mission.getByRole('button', { name: 'Repetir narração' }).click();
  await mission.getByRole('button', { name: 'Voltar para a etapa anterior' }).click();
  await expect(mission).toContainText('Etapa 1 de 7');
  await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
  await expect(mission).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
});

test('tutorial encerra de forma amigável quando um alvo não existe', async ({ page }) => {
  await mockApi(page);
  await loginViaUi(page, '/relatorios');
  await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
  await page.locator('[data-tour="reports-results"]').evaluate((element) => element.remove());

  await page.getByRole('complementary', { name: 'Ajuda contextual' })
    .getByRole('button', { name: /abrir ajuda de relatórios/i })
    .click();
  await page.getByRole('button', { name: /iniciar missão: dominar os relatórios/i }).click();
  await expect(page.locator('.tutorial-notice[role="status"]')).toContainText('foi encerrada com segurança');
  await expect(page.locator('.tutorial-mission-popover')).toHaveCount(0);
});

test('tutorial de relatórios funciona em desktop e mobile e respeita o perfil', async ({ page }) => {
  const isValidationCapture = process.env.TUTORIAL_CAPTURE_VALIDATION === '1';
  const validationSession = isValidationCapture ? tutorialRecordingSession : session;
  await mockApi(page, validationSession, { sanitizedTutorial: isValidationCapture });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await loginViaUi(page, '/relatorios', validationSession);
    await expect(page.getByText(isValidationCapture ? 'Registro Fictício 001' : 'Paciente Hemodinks')).toBeVisible();
    await openReportsTutorial(page);
    await expect(page.locator('.tutorial-mission-popover')).toBeVisible();
    await expectNoGlobalHorizontalOverflow(page);
    if (isValidationCapture) {
      const mission = page.locator('.tutorial-mission-popover');
      await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
      await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
      await expect(mission).toContainText('Etapa 3 de 7');
      await page.screenshot({ path: `artifacts/tutorials/validation/reports-${width}.png` });
    }
    await page.locator('.tutorial-mission-popover').getByRole('button', { name: 'Sair do tutorial' }).click();
  }

  await page.evaluate(() => sessionStorage.clear());
  await mockApi(page, patientSession);
  await loginViaUi(page, '/relatorios', patientSession);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('[data-tour="start-reports-tutorial"]')).toHaveCount(0);
});

test('grava tutorial local de relatórios com dados sanitizados', async ({ page }) => {
  test.skip(process.env.TUTORIAL_LOCAL_RECORDING !== '1', 'Executado somente pelo script de gravação local.');
  const timelineOutput = resolve('artifacts/tutorials/reports/timeline.json');
  const tutorial = TUTORIALS['reports-analytics'];
  const postNarrationMs = 650;
  const recordingOriginEpochMs = Date.now();
  const timelineSteps: Array<{
    index: number;
    id: string;
    visualStartMs: number;
    narrationStartMs: number;
    narrationEndMs: number;
    actionAtMs: number;
  }> = [];
  const elapsed = () => Date.now() - recordingOriginEpochMs;
  const pause = (milliseconds: number) => page.waitForTimeout(milliseconds);
  await mockApi(page, tutorialRecordingSession, { sanitizedTutorial: true });
  await loginViaUi(page, '/relatorios', tutorialRecordingSession);
  await expect(page.getByText('Registro Fictício 001')).toBeVisible();
  // O cabeçalho mostra só o nome; o e-mail fica dentro do menu do usuário.
  await expect(page.getByRole('button', { name: 'Menu do usuário', exact: true })).toContainText('Usuário Fictício');
  await pause(700);
  await page.getByRole('complementary', { name: 'Ajuda contextual' }).getByRole('button', { name: /abrir ajuda de relatórios/i }).click();
  await pause(700);
  await page.getByRole('button', { name: /iniciar missão: dominar os relatórios|reiniciar missão: dominar os relatórios/i }).click();
  const mission = page.locator('.tutorial-mission-popover');
  const runtime = page.locator('[data-tutorial-audio-state]');
  for (const [position, step] of tutorial.steps.entries()) {
    const index = position + 1;
    const narration = getTutorialNarration(step);
    if (!narration.audio) throw new Error(`Etapa ${step.id} não possui MP3 estático.`);
    await expect(mission).toContainText(`Etapa ${index} de ${tutorial.steps.length}`);
    const visualStartMs = elapsed();
    await expect(runtime).toHaveAttribute('data-tutorial-step', step.id);
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
    const narrationStartMs = elapsed();
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'finished', { timeout: 60_000 });
    const narrationEndMs = elapsed();
    await pause(postNarrationMs);
    const actionAtMs = elapsed();
    timelineSteps.push({ index, id: step.id, visualStartMs, narrationStartMs, narrationEndMs, actionAtMs });
    if (step.interaction?.type === 'click') await page.locator(step.interaction.target).click();
    else await mission.getByRole('button', { name: position === tutorial.steps.length - 1 ? 'Concluir tutorial' : 'Continuar tutorial' }).click();
  }
  await expect(page.getByRole('status').filter({ hasText: 'Missão concluída' })).toBeVisible();
  await pause(900);
  await mkdir(dirname(timelineOutput), { recursive: true });
  await writeFile(timelineOutput, JSON.stringify({
    tutorialId: tutorial.id,
    recordingOriginEpochMs,
    preNarrationMs: 0,
    postNarrationMs,
    completedAtMs: elapsed(),
    steps: timelineSteps,
  }, null, 2));
});

const libraryRecordingRoutes: Partial<Record<TutorialId, string>> = {
  'login-clinic': '/',
  'clinic-registration': '/clinicas',
  'team-identification': '/clinicas',
  'patient-registration': '/pacientes',
  'surgery-registration': '/pacientes',
  'billing-management': '/faturamento-medico',
  'report-export': '/relatorios',
  'full-text-search': '/pacientes',
  'user-access': '/usuarios',
  'clinic-switch': '/clinicas',
  'agenda-notifications': '/agenda',
};

for (const tutorialId of Object.keys(libraryRecordingRoutes) as TutorialId[]) {
  test(`grava biblioteca sanitizada: ${tutorialId}`, async ({ page }, testInfo) => {
    test.skip(process.env.TUTORIAL_LIBRARY_RECORDING !== '1');
    const tutorial = TUTORIALS[tutorialId];
    const media = TUTORIAL_MEDIA[tutorialId];
    const recordingSession = tutorialId.startsWith('clinic-') || tutorialId === 'team-identification'
      ? { ...superAdminSession, token: 'token-ficticio-biblioteca', user: { ...superAdminSession.user, nome: 'Administrador Fictício', email: 'admin@example.invalid' } }
      : { ...session, token: 'token-ficticio-biblioteca', user: { ...session.user, nome: 'Usuário Fictício', email: 'tutorial@example.invalid' } };
    await mockApi(page, recordingSession, { sanitizedTutorial: true });
    const route = libraryRecordingRoutes[tutorialId]!;
    if (tutorialId === 'login-clinic') {
      await page.goto('/');
      await page.getByLabel('Email').fill('tutorial@example.invalid');
      await page.locator('#login-password').fill('credencial-ficticia');
    } else {
      await loginViaUi(page, route, recordingSession);
      // Gravação estável: o painel de filtros já aberto, como antes (a missão também o abre sozinha no passo).
      if (tutorialId === 'billing-management') {
        const filters = page.getByRole('button', { name: /^Filtros do faturamento/ });
        if (await filters.getAttribute('aria-expanded') !== 'true') await filters.click();
      }
    }
    await page.waitForTimeout(700);
    const origin = Date.now();
    if (tutorialId === 'login-clinic') {
      await page.getByRole('button', { name: 'Tutorial de acesso' }).click();
    } else {
      const help = page.getByRole('complementary', { name: 'Ajuda contextual' });
      await help.getByRole('button', { name: /Abrir ajuda/i }).click();
      await page.locator(`[data-tour="start-${tutorialId}-tutorial"]`).click();
    }
    const timeline = { tutorialId, slug: media.slug, completedAtMs: 0, steps: [] as Array<Record<string, number | string>> };
    const runtime = page.locator('[data-tutorial-audio-state]');
    for (const [index, step] of tutorial.steps.entries()) {
      await expect(page.locator(step.target)).toBeVisible({ timeout: 10_000 });
      const visualStartMs = Date.now() - origin;
      await expect(runtime).toHaveAttribute('data-tutorial-step', step.id);
      await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
      const narrationStartMs = Date.now() - origin;
      await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'finished', { timeout: 60_000 });
      const narrationEndMs = Date.now() - origin;
      await page.waitForTimeout(650);
      if (step.interaction?.type === 'click') await page.locator(step.interaction.target).click();
      else await page.locator('.tutorial-mission-popover').getByRole('button', { name: index === tutorial.steps.length - 1 ? 'Concluir tutorial' : 'Continuar tutorial' }).click();
      timeline.steps.push({ index: index + 1, id: step.id, visualStartMs, narrationStartMs, narrationEndMs, actionAtMs: Date.now() - origin });
    }
    await page.waitForTimeout(800);
    timeline.completedAtMs = Date.now() - origin;
    await writeFile(testInfo.outputPath('timeline.json'), `${JSON.stringify(timeline, null, 2)}\n`, 'utf8');
  });
}

test('login imediato: permite digitar durante restauração e preserva dados após 401', async ({ page }) => {
  const apiState = await mockApi(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/session/restaurar', async route => {
    await pending;
    await route.fulfill({ status: 401 });
  });
  const loginRequests: string[] = [];
  page.on('request', request => {
    if (/\/api\/users\/(login-context|authenticate)$/.test(new URL(request.url()).pathname)) loginRequests.push(request.url());
  });
  await page.goto('/');
  const email = page.getByLabel('Email', { exact: true });
  const password = page.locator('#login-password');
  const submit = page.locator('[data-tour="login-submit"]');
  await expect(page.getByRole('status')).toContainText('Verificando sessão');
  await email.fill('gmarcone@gmail.com');
  await password.fill(LOGIN_PASSWORD);
  await expect(submit).toBeDisabled();
  await password.press('Enter');
  expect(loginRequests).toEqual([]);
  release();
  await expect(submit).toBeEnabled();
  await expect(email).toHaveValue('gmarcone@gmail.com');
  await expect(password).toHaveValue(LOGIN_PASSWORD);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  expect(apiState.loginPayload).toMatchObject({ email: 'gmarcone@gmail.com', senha: LOGIN_PASSWORD });
  expect(loginRequests).toHaveLength(2);
});

test('login imediato: API indisponível não bloqueia campos durante warm-up best effort', async ({ page }) => {
  await mockApi(page);
  await page.clock.install();
  const apiCalls: string[] = [];
  page.on('request', request => {
    if (/\/(api\/|healthz|readyz|livez)/.test(new URL(request.url()).pathname)) apiCalls.push(request.url());
  });
  await page.route('**/api/**', route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/');
  await expect(page.getByLabel('Email', { exact: true })).toBeEditable();
  await expect(page.locator('#login-password')).toBeEditable();
  await page.getByLabel('Email', { exact: true }).fill(session.user.email);
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.clock.fastForward(180_000);
  await expect.poll(() => apiCalls.map(url => new URL(url).pathname).sort()).toEqual(['/api/session/restaurar', '/api/warmup']);
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText(/Não foi possível conectar ao serviço de acesso agora/)).toBeVisible();
  expect(apiCalls).toHaveLength(3);
  expect(apiCalls[2]).toContain('/api/users/login-context');
  await expect(page.locator('#login-password')).toHaveValue('');
});

test('login wait: explica demora e permite cancelar sem abrir sessão tardia', async ({ page }, testInfo) => {
  await mockApi(page);
  await page.clock.install();
  let calls = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/users/login-context', async route => {
    calls++;
    await pending;
    await route.fulfill({ json: { clinicas: [{ clinicaId: 1, nome: 'Clínica', slug: 'clinica-hemodinks' }] } }).catch(() => {});
  });
  await loginViaUi(page);
  await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Conectando ao serviço de acesso');
  await page.clock.fastForward(12_000);
  await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('primeiro acesso após');
  await page.clock.fastForward(23_000);
  await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Ainda estamos aguardando');
  const cancel = page.getByRole('button', { name: 'Cancelar tentativa' });
  for (const theme of ['light', 'dark']) {
    await applyThemeForAudit(page, theme);
    await expect(cancel).toBeVisible();
    const audit = await new AxeBuilder({ page }).include('.login-cancel-attempt').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(audit.violations).toEqual([]);
    await page.keyboard.press('Tab');
    await cancel.focus();
    await expect(cancel).toHaveCSS('outline-style', 'solid');
    await page.screenshot({ path: testInfo.outputPath(`login-cancel-${theme}.png`) });
  }
  await page.screenshot({ path: testInfo.outputPath('login-wait.png') });
  await page.getByRole('button', { name: 'Cancelar tentativa' }).click();
  await expect(page.getByText(/Tentativa de acesso cancelada/)).toBeVisible();
  release();
  await expect(page.locator('#login-password')).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);
  expect(calls).toBe(1);
});

test('login wait: indisponibilidade permite nova tentativa manual', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/users/login-context', route => route.fulfill({ status: 503, json: {} }));
  await loginViaUi(page);
  await expect(page.getByText(/Não foi possível conectar ao serviço de acesso agora/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancelar tentativa' })).toHaveCount(0);
  await page.unroute('**/api/users/login-context');
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
});

test('login wait: timeout encerra espera sem repetir credenciais e permite nova tentativa', async ({ page }) => {
  test.setTimeout(150_000);
  await mockApi(page);
  await page.clock.install();
  let calls = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/users/login-context', async route => {
    calls++;
    await pending;
    await route.fulfill({ status: 503, json: {} }).catch(() => {});
  });
  await loginViaUi(page);
  await expect.poll(() => calls).toBe(1);
  // XMLHttpRequest timeouts use the browser network clock, not page.clock timers.
  await expect(page.getByText(/O servidor não respondeu dentro do tempo de espera/)).toBeVisible({ timeout: 130_000 });
  await expect(page.locator('#login-password')).toHaveValue('');
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(session.user.email);
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
  await page.clock.fastForward(180_000);
  expect(calls).toBe(1);
  release();
  await page.unroute('**/api/users/login-context');
  await page.clock.resume();
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
});

test('bootstrap: API lenta informa a operação real e retry cancela a tentativa anterior', async ({ page }) => {
  await mockApi(page);
  await page.clock.install();
  let calls = 0;
  let recovering = false;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/legal-acceptances/current', async route => {
    calls++;
    if (!recovering) {
      await pending;
      await route.fulfill({ json: { requiresAcceptance: true } }).catch(() => {});
    } else await route.fallback();
  });
  await loginViaUi(page);
  await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Validando sua sessão, clínica e Termos de Uso');
  await expect(page.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
  await page.clock.fastForward(12_000);
  await expect(page.getByText(/mais de tempo/)).toBeVisible();
  const initialCalls = calls;
  expect(initialCalls).toBeLessThanOrEqual(2);
  await page.clock.fastForward(23_000);
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeFocused();
  recovering = true;
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  release();
  await expect(page.getByRole('heading', { name: 'Documentos jurídicos atualizados' })).toHaveCount(0);
  expect(calls).toBe(initialCalls + 1);
});

test('bootstrap: timeout termina o loading e permite recuperação', async ({ page }) => {
  await mockApi(page);
  await page.clock.install();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/legal-acceptances/current', async route => { await pending; await route.abort().catch(() => {}); });
  // The login overlay also has a progressbar. Wait until the legal bootstrap
  // request has started (and its deadline is armed) before advancing time.
  const validationStarted = page.waitForRequest(request => new URL(request.url()).pathname === '/api/legal-acceptances/current');
  await loginViaUi(page);
  await validationStarted;
  await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Validando sua sessão, clínica e Termos de Uso');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await page.clock.fastForward(60_001);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByText('A conexão demorou demais. Tente novamente.')).toBeVisible();
  release();
  await page.unroute('**/api/legal-acceptances/current');
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
});

for (const status of [503, 500]) {
  test(`bootstrap: falha ${status} não expõe detalhes e permite retry`, async ({ page }) => {
    await mockApi(page);
    await page.route('**/api/legal-acceptances/current', route => route.fulfill({ status, json: { message: 'STACK token tenant-secret' } }));
    await loginViaUi(page);
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
    await expect(page.getByText('STACK token tenant-secret')).toHaveCount(0);
    await page.unroute('**/api/legal-acceptances/current');
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  });
}

for (const status of [401, 403, 400]) {
  test(`bootstrap: validação ${status} bloqueia dados operacionais e preserva contexto`, async ({ page }) => {
    await mockApi(page);
    const operational: string[] = [];
    page.on('request', request => {
      if (/\/api\/(dashboard|pacientes|configuracoes-sistema)/.test(request.url())) operational.push(request.url());
    });
    await page.route('**/api/legal-acceptances/current', route => route.fulfill({ status, json: { message: 'internal clinic-id' } }));
    const validationResponse = page.waitForResponse(response => response.url().endsWith('/api/legal-acceptances/current') && response.status() === status);
    await loginViaUi(page);
    await validationResponse;
    if (status === 401) {
      await expect(page.getByText('Sua sessao expirou. Entre novamente para continuar.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Acesso ao sistema' })).toBeVisible();
      await expect(page).toHaveURL(/\/$/);
      expect(await page.evaluate(() => sessionStorage.getItem('hemodinks.session'))).toBeNull();
    } else {
      await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
      expect(await page.evaluate(() => sessionStorage.getItem('hemodinks.session'))).toBeNull();
    }
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);
    expect(operational).toEqual([]);
    await expect(page.getByText('internal clinic-id')).toHaveCount(0);
    if (status !== 401) {
      await page.unroute('**/api/legal-acceptances/current');
      const retried = page.waitForRequest(request => new URL(request.url()).pathname === '/api/legal-acceptances/current');
      await page.getByRole('button', { name: 'Tentar novamente' }).click();
      expect((await retried).headers().authorization).toBe(`Bearer ${session.token}`);
      await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    }
  });
}

test('bootstrap: clínica autorizada só carrega dados após validação e mantém tenant', async ({ page }) => {
  const scopedSession = { ...session, token: `test.${Buffer.from(JSON.stringify({ clinicaSlug: 'clinica-hemodinks', clinicaId: '1' })).toString('base64url')}.signature` };
  await mockApi(page, scopedSession);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const headers: Record<string, string>[] = [];
  await page.route('**/api/legal-acceptances/current', async route => { await pending; await route.fallback(); });
  page.on('request', request => {
    if (/\/api\/(dashboard|configuracoes-sistema)/.test(request.url())) headers.push(request.headers());
  });
  await loginViaUi(page, '/', scopedSession);
  await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Validando sua sessão, clínica e Termos de Uso');
  expect(headers).toEqual([]);
  release();
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await expect.poll(() => headers.length).toBeGreaterThan(0);
  for (const header of headers) {
    expect(header.authorization).toBe(`Bearer ${scopedSession.token}`);
    expect(header['x-clinica-slug']).toBe('clinica-hemodinks');
    expect(header['x-clinica-id']).toBe('1');
  }
});

for (const profile of [session, superAdminSession, patientSession,
  ...[{ perfilId: 2, perfilNome: 'Medicos' }, { perfilId: 4, perfilNome: 'Controller' }, { perfilId: 6, perfilNome: 'Equipe' }]
    .map(role => ({ ...session, user: { ...session.user, ...role } })),
]) {
  test(`bootstrap: preserva rotas e permissões de ${profile.user.perfilNome}`, async ({ page }) => {
    await mockApi(page, profile);
    await loginViaUi(page, '/', profile);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await page.goto('/usuarios');
    if ([2, 3, 4].includes(profile.user.perfilId)) {
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('heading', { name: 'Usuários', exact: true })).toHaveCount(0);
    } else await expect(page).toHaveURL(/\/usuarios$/);
  });
}

for (const variant of [{ width: 390, theme: 'light' }, { width: 1280, theme: 'dark' }]) {
  test(`bootstrap: acessibilidade do loading em ${variant.width}px e tema ${variant.theme}`, async ({ page }, testInfo) => {
    await mockApi(page);
    await page.addInitScript(theme => localStorage.setItem('hemodinks.theme', theme), variant.theme);
    await page.setViewportSize({ width: variant.width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/legal-acceptances/current', async route => { await pending; await route.fallback(); });
    await loginViaUi(page);
    await expect(page.getByRole('progressbar')).toBeVisible();
    await expect(page.locator('.auth-panel')).toHaveAttribute('inert', '');
    expect(await page.locator('.loader-ring').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    expect((await new AxeBuilder({ page }).include('.loading-overlay').analyze()).violations).toEqual([]);
    await expectNoGlobalHorizontalOverflow(page);
    await page.screenshot({ path: testInfo.outputPath('bootstrap.png') });
    release();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
  });
}

test('bootstrap: nova sessão sem acesso não reutiliza dados da clínica anterior', async ({ page }) => {
  const apiState = await mockApi(page);
  let releaseLogout!: () => void;
  const pendingLogout = new Promise<void>(resolve => { releaseLogout = resolve; });
  await page.route('**/api/session/sair', async route => {
    await pendingLogout;
    await route.fallback();
  });
  await loginViaUi(page);
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  await page.goto('/pacientes');
  await expect(page.getByRole('cell', { name: paciente.nomePaciente, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Menu do usuário', exact: true }).click();
  const logout = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/sair');
  await page.getByRole('button', { name: /sair/i }).click();
  await expect(page.getByRole('heading', { name: 'Acesso ao sistema' })).toBeVisible();
  // A tela de login aparece antes da revogação; só recarregue após encerrar a sessão no mock.
  expect(apiState.authenticated).toBe(true);
  releaseLogout();
  expect((await logout).status()).toBe(204);
  expect(apiState.authenticated).toBe(false);
  await page.route('**/api/users/login-context', route => route.fulfill({ json: { clinicas: [{ clinicaId: 2, nome: 'Clínica Beta', slug: 'beta' }] } }));
  await page.route('**/api/users/authenticate', route => route.fulfill({ json: {
    ...session.user, id: 199, clinicaId: 2, clinicaSlug: 'beta', token: 'beta-token',
  } }));
  await page.route('**/api/legal-acceptances/current', route => route.fulfill({ status: 403, json: {} }));
  const operational: string[] = [];
  page.on('request', request => {
    if (/\/api\/(dashboard|pacientes|configuracoes-sistema)/.test(request.url())) operational.push(request.url());
  });
  const restored = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/restaurar');
  await page.reload();
  expect((await restored).status()).toBe(401);
  await page.getByLabel('Email').fill(session.user.email);
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Operação não permitida.')).toBeVisible();
  await expect(page.getByText(paciente.nomePaciente, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);
  expect(operational).toEqual([]);
});


test('dashboard operacional preserva fundo, tema e navegação nas larguras solicitadas', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await mockApi(page);
  await loginViaUi(page, '/dashboard');
  await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), George$/ })).toBeVisible();
  await expect(page.locator('.dashboard-skeleton')).toHaveCount(0);
  if (await page.locator('html').getAttribute('data-theme') === 'dark') await chooseTheme(page, 'Claro');
  const background = await page.locator('.app-shell').evaluate(el => {
    const style = getComputedStyle(el);
    return { image: style.backgroundImage, size: style.backgroundSize, position: style.backgroundPosition, attachment: style.backgroundAttachment };
  });
  expect(background.image).toContain('plano-de-fundo.jpg');
  expect(background.size.split(', ').every(value => value === 'cover')).toBe(true);
  expect(background.position.split(', ').every(value => value === '50% 50%')).toBe(true);
  expect(background.attachment.split(', ').every(value => value === 'fixed')).toBe(true);
  for (const selector of ['.dashboard-stat', '.side-nav-patients', '.dashboard-actions button', '.dashboard-pending']) {
    const style = await page.locator(selector).first().evaluate(el => ({ background: getComputedStyle(el).backgroundColor, opacity: getComputedStyle(el).opacity }));
    expect(style.background).toMatch(/(?:0\.3|30%)/);
    expect(style.opacity).toBe('1');
  }
  for (const selector of ['.dashboard-stat', '.dashboard-actions button']) {
    const card = page.locator(selector).first();
    await card.hover();
    await expect.poll(() => card.evaluate(el => getComputedStyle(el).transform)).toContain('1.025');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => card.evaluate(el => getComputedStyle(el).transform)).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.mouse.move(0, 0);
  }
  for (const width of [1440, 1366, 1280, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: width === 768 ? 430 : 900 });
    await expectNoGlobalHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Menu do usuário', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sair', exact: true })).toBeVisible();
    const menu = await page.locator('.user-menu-panel').boundingBox();
    expect(menu!.x).toBeGreaterThanOrEqual(0);
    expect(menu!.x + menu!.width).toBeLessThanOrEqual(width);
    await page.keyboard.press('Escape');
    if (width <= 980) {
      await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Menu do sistema' })).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await page.screenshot({ path: testInfo.outputPath(`dashboard-light-${width}.png`), fullPage: true });
    await chooseTheme(page, 'Escuro');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await settleStyleTransitions(page);
    await expectNoGlobalHorizontalOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`dashboard-dark-${width}.png`), fullPage: true });
    if (width === 1440 || width === 390) {
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations.filter(item => item.impact === 'serious' || item.impact === 'critical')).toEqual([]);
    }
    await chooseTheme(page, 'Claro');
  }
  await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Novo paciente', exact: true })).toBeVisible();
});


test('transparência é consistente entre módulos e controles de ação', async ({ page }, testInfo) => {
  await mockApi(page);
  await loginViaUi(page, '/dashboard');
  async function expectAlpha(selector: string, alpha: string) {
    const elements = page.locator(selector);
    await expect(elements.first()).toBeVisible();
    for (const element of await elements.all()) {
      if (!await element.isVisible()) continue;
      const style = await element.evaluate(el => ({ background: getComputedStyle(el).backgroundColor, opacity: getComputedStyle(el).opacity }));
      expect(style.background).toContain(`/ ${alpha})`);
      expect(style.opacity).toBe('1');
    }
  }
  await expectAlpha('.side-nav button', '0.3');
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Usuários/ }).click();
  await expect(page.getByRole('heading', { name: 'Usuários', exact: true })).toBeVisible();
  await expect(page.locator('.row-actions .icon-button').first()).toBeVisible();
  await expectAlpha('.side-nav button', '0.3');
  await expectAlpha('.row-actions .icon-button', '0.4');
  // Excluir saiu da linha de usuários (menu "⋯"); o botão de perigo da linha é conferido em Grupos médicos.
  await page.screenshot({ path: testInfo.outputPath('usuarios-transparencia.png'), fullPage: true });
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Grupos médicos/ }).click();
  await page.locator('.row-actions .icon-button.danger').first().hover();
  await expectAlpha('.row-actions .icon-button.danger', '0.4');
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Usuários/ }).click();
  await page.getByRole('button', { name: 'Novo usuário', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Novo usuário', exact: true })).toBeVisible();
  await expectAlpha('.date-picker-button, .form-panel .primary-action', '0.4');
  await expectAlpha('.side-nav button', '0.3');
  await page.screenshot({ path: testInfo.outputPath('formulario-transparencia.png'), fullPage: true });
});


test('warmup: pending request leaves login usable and reload does not repeat it', async ({ page }) => {
  await mockApi(page);
  let calls = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/warmup', async route => {
    calls++;
    expect(route.request().headers()['authorization']).toBeUndefined();
    expect(route.request().headers()['x-clinica-slug']).toBeUndefined();
    await pending;
    await route.fulfill({ status: 204 }).catch(() => {});
  });
  await page.goto('/');
  await expect.poll(() => calls).toBe(1);
  await loginViaUi(page);
  await expect(page.getByRole('heading', { name: 'Painel inicial', exact: true })).toBeVisible();
  release();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Painel inicial', exact: true })).toBeVisible();
  expect(calls).toBe(1);
});

test('warmup: failure does not prevent the existing login flow', async ({ page }) => {
  await mockApi(page);
  let calls = 0;
  await page.route('**/api/warmup', route => { calls++; return route.fulfill({ status: 503 }); });
  await page.goto('/');
  await expect.poll(() => calls).toBe(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await loginViaUi(page);
  await expect(page.getByRole('heading', { name: 'Painel inicial', exact: true })).toBeVisible();
  expect(calls).toBe(1);
});

registerAgendaResponsiveCases({ mockApi, loginViaUi });

registerAgendaMonthCases({ mockApi, loginViaUi });

registerAgendaRecipientCases({ mockApi, loginViaUi });

registerAgendaEmailCases({ mockApi, loginViaUi });

registerAgendaViewCases({ mockApi, loginViaUi });

registerAgendaAllDayCases({ mockApi, loginViaUi });


test('homologation preparation: waits before credentials and cancellation prevents login', async ({ page }) => {
  test.skip(process.env.VITE_LOGIN_PREPARATION_ENABLED !== 'true');
  await mockApi(page);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/warmup', async route => { await held; await route.fulfill({ status: 204 }).catch(() => {}); });
  let loginRequests = 0;
  page.on('request', request => { if (request.url().includes('/login-context')) loginRequests++; });
  await page.goto('/');
  await page.getByLabel('Email', { exact: true }).fill(session.user.email);
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Preparando o ambiente…')).toBeVisible();
  expect(loginRequests).toBe(0);
  await page.getByRole('button', { name: 'Cancelar tentativa' }).click();
  release();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
  expect(loginRequests).toBe(0);
  await expect(page.locator('#login-password')).toHaveValue('');
});

test('homologation preparation: failure allows a fresh attempt and successful login', async ({ page }) => {
  test.skip(process.env.VITE_LOGIN_PREPARATION_ENABLED !== 'true');
  await mockApi(page);
  let available = false;
  await page.route('**/api/warmup', route => route.fulfill({ status: available ? 204 : 503 }));
  let loginRequests = 0;
  page.on('request', request => { if (request.url().includes('/login-context')) loginRequests++; });
  await page.goto('/');
  await page.getByLabel('Email', { exact: true }).fill(session.user.email);
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText(/Nenhuma credencial foi enviada/)).toBeVisible({ timeout: 30_000 });
  expect(loginRequests).toBe(0);
  available = true;
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect.poll(() => loginRequests).toBe(1);
  await expect(page.getByRole('heading', { name: 'Acesso ao sistema' })).not.toBeVisible();
});

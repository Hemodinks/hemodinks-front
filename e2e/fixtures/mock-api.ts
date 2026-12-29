import { expect, type Page } from '@playwright/test';
import { session, paciente, cbhpmItem, opmeFornecedor, user, agendaEvent } from './session-data';
import { paged, type Payload, buildPacienteFromPayload, buildUserFromPayload, buildAgendaEventFromPayload } from './payload-builders';

export async function mockApi(page: Page, loginSession = session, options: {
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
    // #519: regras de pendências antes da cirurgia (Opções → Configurações → Clínica).
    pendenciasCirurgia: { dias: 7, exigirOpme: false, exigirDocumento: false },
    pendenciasCirurgiaPayload: null as Payload | null,
    // #417: modelos de mensagem do WhatsApp da clínica e registros do link (sem texto).
    mensagensWhatsapp: {
      preOperatorio: 'Olá, {primeiroNome}! Sua cirurgia está marcada para {data} às {hora}, no {hospital}.',
      posOperatorio: 'Olá, {primeiroNome}! Esperamos que sua recuperação esteja tranquila.',
      lembreteConsulta: 'Olá, {primeiroNome}! Lembrete da sua consulta em {data} às {hora}, no {hospital}.',
    },
    whatsappRegistros: [] as number[],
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
            currentVersion: '1.3',
            acceptedVersion: state.legalAccepted ? '1.3' : null,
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
          currentDocumentVersion: '1.3',
          documentVersion: state.privacyPreference ? '1.3' : null,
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

    if (path === '/api/mensagens-whatsapp') {
      if (method === 'PUT') state.mensagensWhatsapp = request.postDataJSON() as typeof state.mensagensWhatsapp;
      return route.fulfill({ json: state.mensagensWhatsapp });
    }

    const whatsappMatch = path.match(/^\/api\/pacientes\/(\d+)\/whatsapp$/);
    if (whatsappMatch && method === 'POST') {
      state.whatsappRegistros.push(Number(whatsappMatch[1]));
      return route.fulfill({ status: 204, body: '' });
    }

    if (path === '/api/pendencias-cirurgia/configuracao') {
      if (method === 'PUT') {
        state.pendenciasCirurgiaPayload = request.postDataJSON() as Payload;
        state.pendenciasCirurgia = state.pendenciasCirurgiaPayload as typeof state.pendenciasCirurgia;
      }
      return route.fulfill({ json: state.pendenciasCirurgia });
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

    // #541: sem preços cadastrados, nenhuma cirurgia é comparada.
    if (path === '/api/convenios-procedimentos-precos/') return route.fulfill({ json: [] });
    // Monitoramento vazio: os tutoriais de Opções abrem direto na seção (antes a página ficava em Configurações).
    if (path === '/api/monitoramento/erros' && method === 'GET') return route.fulfill({ json: { items: [], page: 1, pageSize: 25, totalItems: 0, totalPages: 0 } });
    if (path === '/api/platform/uso-sistema' && method === 'GET') return route.fulfill({ json: {
      inicio: '2026-11-30', fim: '2026-12-29', inicioAnterior: null, fimAnterior: null, clinicaId: null, hoje: '2026-12-29', retencaoMeses: 12,
      primeiroRegistro: null, total: 0, totalAnterior: 0, itens: [], porDia: [], clinicas: [],
    } });

    if (path === '/api/faturamentos-medicos/pago-x-combinado') {
      return route.fulfill({ json: { modelo: 'percentual-por-convenio', modeloPadrao: 'percentual-por-convenio', percentualPadrao: 50, convenios: [], itens: [],
        total: { comparadas: 0, abaixoDoCombinado: 0, semPreco: 0, semValorPago: 0, emAberto: 0, combinado: 0, pago: 0, explicadoPorGlosa: 0, semExplicacao: 0, pagoAMais: 0 } } });
    }
    if (path === '/api/faturamentos-medicos/pago-x-combinado/configuracao') {
      return route.fulfill({ json: { modelo: 'percentual-por-convenio', percentualPadrao: 50, convenios: [] } });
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

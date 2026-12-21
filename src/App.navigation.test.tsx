vi.mock('./services/sessionService', async (importOriginal) => ({ ...(await importOriginal<object>()), restoreSession: vi.fn().mockResolvedValue(null) }));
vi.mock('./services', async () => (await import('./test/appServicesMock')).createServicesMock());
vi.mock('./services/mfaService', async () => (await import('./test/appServicesMock')).createMfaServiceMock());
import { screen, waitFor, within } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildEmptyForm } from './features/events/AgendaPage';
import * as api from './services';
import type { User } from './types';
import { baseUser, buildMedicalLicense, paged } from './test/appTestData';
import { openUsersModule, renderAuthenticatedApp } from './test/appTestUi';
import { resetAppTestState } from './test/appTestSetup';


// O menu "Visual do sistema" fecha se o foco sair dele (ex.: a página termina de carregar e recebe o foco).
// Abre e escolhe até a opção ficar marcada, sem depender do instante do carregamento.
async function chooseInAppearanceMenu(user: ReturnType<typeof userEvent.setup>, option: 'Claro' | 'Escuro') {
  await waitFor(async () => {
    if (!screen.queryByRole('group', { name: 'Visual do sistema' })) await user.click(screen.getByRole('button', { name: 'Visual do sistema' }));
    const button = within(screen.getByRole('group', { name: 'Visual do sistema' })).getByRole('button', { name: option });
    if (button.getAttribute('aria-pressed') !== 'true') await user.click(button);
    expect(document.documentElement.getAttribute('data-theme')).toBe(option === 'Escuro' ? 'dark' : null);
  });
}

describe('App — navegação, permissões, agenda e configurações', () => {
  beforeEach(resetAppTestState);

  it('libera menu administrativo completo e CRUD de clinicas para superadministrador', async () => {
    const { user } = await renderAuthenticatedApp({
      sessionOverrides: { perfilId: 5, perfilNome: 'SuperAdministrador' },
    });
    vi.mocked(api.listPlatformClinics).mockResolvedValue([]);

    const sidebar = await screen.findByLabelText('Menu da clínica');
    expect(within(sidebar).getByRole('button', { name: /usuários/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /pacientes/i })).toBeInTheDocument();
    const billingMenu = within(sidebar).getByRole('button', { name: /^faturamento/i });
    expect(billingMenu).toHaveAttribute('aria-expanded', 'false');
    await user.click(billingMenu);
    expect(billingMenu).toHaveAttribute('aria-expanded', 'true');
    expect(within(sidebar).getByRole('button', { name: /gestão de faturamento/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /^relatórios$/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /grupos médicos/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /^clínicas$/i })).toBeInTheDocument();

    await user.click(within(sidebar).getByRole('button', { name: /^clínicas$/i }));
    expect(await screen.findByRole('heading', { name: 'Clínicas', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText('Nenhuma clínica cadastrada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /nova clínica/i }));
    const planSelect = screen.getByLabelText('Plano');
    expect(planSelect).toHaveValue('Trial');
    expect(within(planSelect).getByRole('option', { name: 'Completa' })).toBeInTheDocument();
    expect(screen.getByLabelText('Trial até')).toBeInTheDocument();
    await user.selectOptions(planSelect, 'Completa');
    expect(screen.queryByLabelText('Trial até')).not.toBeInTheDocument();
    await user.selectOptions(planSelect, 'Parcial');
    expect(screen.queryByLabelText('Trial até')).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Módulos contratados' })).toBeInTheDocument();
    expect(screen.getByLabelText('Pacientes')).toBeInTheDocument();
    const clinicPassword = screen.getByLabelText('Senha inicial');
    expect(clinicPassword).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Mostrar senha inicial' }));
    expect(clinicPassword).toHaveAttribute('type', 'text');

    const navigationButtons = within(within(sidebar).getByRole('navigation', { name: 'Navegação principal' })).getAllByRole('button');
    expect(navigationButtons.at(-2)).toHaveTextContent('Tutoriais interativos');
    // O suporte agora abre um painel (botão), e não mais um link mailto direto.
    expect(navigationButtons.at(-1)).toHaveAccessibleName('Falar com o suporte');
    expect(navigationButtons.at(-1)).toHaveAttribute('aria-expanded', 'false');
  });

  it('permite ao superadministrador editar o próprio perfil sem rebaixá-lo', async () => {
    const ownUser: User = {
      ...baseUser,
      id: 99,
      nome: 'George Marcone',
      email: 'gmarcone@gmail.com',
      telefone: '+5581999999999',
      crm: null,
      crmUf: null,
      perfilId: 5,
      perfilNome: 'SuperAdministrador',
    };
    vi.mocked(api.getUsers).mockResolvedValue(paged([ownUser]));
    vi.mocked(api.getUser).mockResolvedValue(ownUser);
    vi.mocked(api.updateUser).mockResolvedValue({ ...ownUser, nome: 'George Marcone Atualizado' });
    const { user } = await renderAuthenticatedApp({
      sessionOverrides: {
        id: ownUser.id,
        nome: ownUser.nome,
        email: ownUser.email,
        perfilId: ownUser.perfilId,
        perfilNome: ownUser.perfilNome,
      },
    });

    await openUsersModule(user);
    const row = await screen.findByRole('row', { name: /George Marcone/ });
    await user.click(within(row).getByTitle('Editar'));

    const profileSelect = screen.getByLabelText('Perfil');
    expect(profileSelect).toHaveValue('5');
    expect(within(profileSelect).getByRole('option', { name: 'SuperAdministrador' })).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Nome completo'));
    await user.type(screen.getByLabelText('Nome completo'), 'George Marcone Atualizado');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(api.updateUser).toHaveBeenCalledWith(
      ownUser.id,
      expect.objectContaining({ perfilId: 5, nome: 'George Marcone Atualizado' }),
      'jwt-token',
    ));
  });

  it('exibe todos os módulos ao superadministrador mesmo em plano parcial', async () => {
    await renderAuthenticatedApp({
      sessionOverrides: {
        perfilId: 5,
        perfilNome: 'SuperAdministrador',
        modulosLiberados: ['pacientes'],
      },
    });

    const sidebar = await screen.findByLabelText('Menu da clínica');
    expect(within(sidebar).getByRole('button', { name: /pacientes/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /usuários/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /^faturamento/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /agenda e notificações/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /^clínicas$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^pacientes/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^usuários/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^agenda e notificações/i })).toBeInTheDocument();
  });

  it('nao exibe erro no dashboard quando o resumo retorna 403 para medico', async () => {
    vi.mocked(api.getDashboardSummary).mockRejectedValue(new Error('Request failed with status code 403'));

    await renderAuthenticatedApp({
      sessionOverrides: {
        perfilId: 2,
        perfilNome: 'Medicos',
        nome: 'Dra. Ana',
        licenca: buildMedicalLicense(),
      },
    });

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await waitFor(() => {
      expect(api.getDashboardSummary).toHaveBeenCalledWith('jwt-token');
    });
    await waitFor(() => {
      expect(api.getPacientes).toHaveBeenCalledWith('jwt-token', { page: 1, pageSize: 10, search: '', sortBy: 'data', sortDirection: 'desc' });
    });
    expect(within(screen.getByLabelText('Menu da clínica')).getByRole('button', { name: /^pacientes/i })).toHaveTextContent('1');
    expect((await screen.findAllByLabelText('Indicador indisponível')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/request failed with status code 403/i)).not.toBeInTheDocument();
  });

  it('abre a agenda por URL direta', async () => {
    const { user } = await renderAuthenticatedApp({ initialPath: '/agenda' });

    expect(await screen.findByRole('heading', { name: 'Agenda e notificações' })).toBeInTheDocument();
    const newEventButtons = await screen.findAllByRole('button', { name: /^novo evento$/i });
    expect(newEventButtons[0]).toBeInTheDocument();
    await user.click(newEventButtons[0]);
    expect(await screen.findByRole('heading', { name: 'Novo evento', level: 2 })).toBeInTheDocument();
    expect(api.getAgendaEvents).toHaveBeenCalled();
  });

  it('mantem o formulario da agenda valido quando o horario padrao cruza a meia-noite', () => {
    const form = buildEmptyForm('2026-07-02', false, undefined, new Date(2026, 6, 2, 22, 20, 0));

    expect(form.startDate).toBe('2026-07-02');
    expect(form.startTime).toBe('23:00');
    expect(form.endDate).toBe('2026-07-03');
    expect(form.endTime).toBe('00:00');
  });

  it('exclui apenas o evento clicado na agenda', async () => {
    // eslint-disable-next-line no-restricted-syntax -- dia local dos dois lados (teste e componente no mesmo fuso)
    const today = new Date();
    // The selected agenda day is local; UTC literals can move an event to tomorrow.
    const atLocalHour = (hour: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour).toISOString();
    vi.mocked(api.getAgendaEvents).mockResolvedValue([
      {
        id: 101,
        userId: 1,
        userName: 'George Marcone',
        medicalUserId: null,
        medicalUserName: null,
        title: 'Evento A',
        description: 'Primeiro evento',
        start: atLocalHour(12),
        end: atLocalHour(13),
        notifyMedicalProfile: false,
        notifyUser: false,
        reminderPeriodMinutes: null,
        lastReminderSentAt: null,
        nextReminderAt: null,
        isCompleted: false,
        completedAt: null,
        createdAt: atLocalHour(11),
        updatedAt: null,
      },
      {
        id: 202,
        userId: 1,
        userName: 'George Marcone',
        medicalUserId: null,
        medicalUserName: null,
        title: 'Evento B',
        description: 'Segundo evento',
        start: atLocalHour(15),
        end: atLocalHour(16),
        notifyMedicalProfile: false,
        notifyUser: false,
        reminderPeriodMinutes: null,
        lastReminderSentAt: null,
        nextReminderAt: null,
        isCompleted: false,
        completedAt: null,
        createdAt: atLocalHour(14),
        updatedAt: null,
      },
    ]);

    const { user } = await renderAuthenticatedApp();

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await user.click(within(screen.getByLabelText('Menu da clínica')).getByRole('button', { name: /agenda e notificações/i }));
    expect(await screen.findByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Evento A$/ })).toBeInTheDocument();
    const selectedDay = await screen.findByRole('region', { name: 'Eventos da data selecionada' });
    const eventCards = await within(selectedDay).findAllByRole('article');
    expect(eventCards).toHaveLength(2);
    const eventCard = eventCards.find(card => within(card).queryByText('Evento A'));
    expect(eventCard).toBeDefined();

    await user.click(within(eventCard as HTMLElement).getByLabelText('Excluir'));

    const confirmDialog = await screen.findByRole('dialog', { name: 'Excluir evento?' });
    expect(within(confirmDialog).getByText(/Deseja excluir "Evento A"/i)).toBeInTheDocument();
    expect(api.deleteAgendaEvent).not.toHaveBeenCalled();

    await user.click(within(confirmDialog).getByRole('button', { name: 'Sim' }));

    await waitFor(() => expect(api.deleteAgendaEvent).toHaveBeenCalledWith(101, 'jwt-token'));
    expect(api.deleteAgendaEvent).toHaveBeenCalledTimes(1);
    expect(api.deleteAgendaEvent).not.toHaveBeenCalledWith(202, 'jwt-token');
  });

  it('alterna entre tema claro e escuro no painel logado', async () => {
    const { user } = await renderAuthenticatedApp();

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('hemodinks.theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: /^opções$/i }));
    expect(await screen.findByRole('heading', { name: 'Opções', level: 1 })).toBeInTheDocument();
    // A página de Opções carrega sob demanda; espera terminar antes de abrir o menu do topo.
    expect(await screen.findByRole('group', { name: 'Tema do sistema' })).toBeInTheDocument();

    await chooseInAppearanceMenu(user, 'Claro');

    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(localStorage.getItem('hemodinks.theme')).toBe('light');

    await chooseInAppearanceMenu(user, 'Escuro');

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('hemodinks.theme')).toBe('dark');
  });

  it('remove a edicao da marca das configuracoes do sistema', async () => {
    const { user } = await renderAuthenticatedApp();

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^opções$/i }));
    expect(await screen.findByRole('heading', { name: 'Opções', level: 1 })).toBeInTheDocument();

    expect(screen.queryByLabelText('Nome exibido no sistema')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Foto da empresa')).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Tema do sistema' })).toBeInTheDocument();
    expect(api.updateSystemSettings).not.toHaveBeenCalled();
  });

  it('abre o monitoramento dentro de opções e apresenta os campos técnicos do erro', async () => {
    vi.mocked(api.getMonitoringErrors).mockResolvedValue({
      items: [{
        timestamp: '2026-08-25T18:45:00-03:00',
        module: 'Pacientes',
        classFlow: ['HemodinksAPI.Application.Features.Pacientes.GetPaciente', 'HemodinksAPI.Api.PacienteEndpointExtensions'],
        method: 'Handle',
        line: 57,
        technicalDescription: 'System.InvalidOperationException: Falha técnica',
        userName: 'George Marcone',
        userEmail: 'george@example.com',
        query: 'SELECT [p].[Id] FROM [Pacientes] AS [p]',
        databaseOperation: 'SELECT',
        requestId: 'request-123',
      }],
      page: 1,
      pageSize: 25,
      totalItems: 1,
      totalPages: 1,
    });
    const { user } = await renderAuthenticatedApp();

    await user.click(await screen.findByRole('button', { name: /^opções$/i }));
    await user.click(await screen.findByRole('button', { name: 'Monitoramento' }));

    expect(await screen.findByText('System.InvalidOperationException: Falha técnica')).toBeInTheDocument();
    expect(screen.getByText('Pacientes')).toBeInTheDocument();
    expect(screen.getAllByText('George Marcone').length).toBeGreaterThan(0);
    expect(screen.getByText('george@example.com')).toBeInTheDocument();
    expect(screen.getByText('57')).toBeInTheDocument();
    expect(api.getMonitoringErrors).toHaveBeenCalledWith('jwt-token', 1);

    await user.click(screen.getByRole('button', { name: 'Limpar logs' }));
    const dialog = await screen.findByRole('dialog', { name: 'Limpar logs de erro?' });
    await user.click(within(dialog).getByRole('button', { name: 'Limpar logs' }));

    await waitFor(() => expect(api.clearMonitoringErrors).toHaveBeenCalledWith('jwt-token'));
    expect(await screen.findByText('Logs de erro limpos com sucesso.')).toBeInTheDocument();
    expect(screen.queryByText('System.InvalidOperationException: Falha técnica')).not.toBeInTheDocument();
  });

  it('nao abre sessoes ativas para administrador mesmo pela URL', async () => {
    await renderAuthenticatedApp({ initialPath: '/opcoes?aba=sessoes' });

    expect(await screen.findByRole('group', { name: 'Tema do sistema' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Monitoramento' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sessões ativas' })).not.toBeInTheDocument();
  });

  it('libera so a aba Configuracoes de Opcoes para medico, sem abas administrativas nem auditoria', async () => {
    await renderAuthenticatedApp({
      initialPath: '/opcoes?aba=auditoria',
      sessionOverrides: { perfilId: 2, perfilNome: 'Médicos' },
    });

    expect(await screen.findByRole('heading', { name: 'Aparência' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Painel inicial e ferramentas' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Seções de opções' })).not.toBeInTheDocument();
    expect(screen.queryByText('Auditoria de configurações')).not.toBeInTheDocument();
    expect(screen.queryByText('Alterações de configurações')).not.toBeInTheDocument();
  });

  it('continua bloqueando Opcoes para paciente', async () => {
    await renderAuthenticatedApp({
      initialPath: '/opcoes',
      sessionOverrides: { perfilId: 3, perfilNome: 'Pacientes' },
    });

    await waitFor(() => {
      expect(window.location.pathname).not.toBe('/opcoes');
    });
    expect(screen.queryByRole('heading', { name: 'Aparência' })).not.toBeInTheDocument();
  });

  it('leva medico para o painel ao entrar mesmo quando a URL inicial e meu cadastro', async () => {
    await renderAuthenticatedApp({
      initialPath: '/meu-cadastro',
      sessionOverrides: {
        perfilId: 2,
        perfilNome: 'Medicos',
        nome: 'Dra. Ana',
      },
    });

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/dashboard');
    });
  });

  it('abre as notificacoes do usuario logado', async () => {
    vi.mocked(api.getDashboardSummary).mockResolvedValue({
      usersCount: 1,
      activeUsersCount: 1,
      pacientesCount: 1,
      activePatientsCount: 1,
      pendingPaymentsCount: 1,
      patientFilesCount: 0,
      upcomingEventsCount: 0,
    });
    vi.mocked(api.getDashboardNotifications).mockResolvedValue([
      {
        id: 10,
        tipo: 'PagamentoPendente',
        titulo: 'Pagamento pendente',
        mensagem: 'Paciente Paciente Hemodinks possui pagamento pendente.',
        pacienteId: 10,
        nomePaciente: 'Paciente Hemodinks',
        medico: 'Dra. Ana',
        procedimento: 'Consulta',
        data: '2026-06-01T00:00:00Z',
      },
    ]);

    const { user } = await renderAuthenticatedApp();

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^notificações/i }));

    expect(api.getDashboardNotifications).toHaveBeenCalledWith('jwt-token');

    const dialog = await screen.findByRole('dialog', { name: 'Notificações' });
    expect(await within(dialog).findByRole('button', { name: 'Todas 1' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByRole('button', { name: 'Pendências 1' })).toBeInTheDocument();
    // Pendência (pagamento) não tem estado de leitura e leva ao faturamento.
    expect(within(dialog).queryByText('Não lida')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Pagamento pendente.*Abrir faturamento/ })).toBeInTheDocument();
    expect(within(dialog).getByText('Pagamento pendente')).toBeInTheDocument();
    expect(within(dialog).getByText('Paciente Hemodinks')).toBeInTheDocument();
    expect(within(dialog).getByText('Médico: Dra. Ana')).toBeInTheDocument();
    expect(within(dialog).getByText('Procedimento: Consulta')).toBeInTheDocument();
  });

  it('mostra ao SuperAdmin os avisos da plataforma no sino e marca como lidos ao abrir', async () => {
    vi.mocked(api.getPlatformNotifications).mockResolvedValue({ naoLidas: 1, itens: [{
      id: 3, tipo: 'suporte-duvida', titulo: 'Dra. Ana (Clínica Beta) enviou uma dúvida sobre "Erro ao salvar"',
      resumo: 'O cadastro não salva.', clinicaNome: 'Clínica Beta', dataCadastro: '2026-12-02T12:00:00Z', lidaEm: null,
    }] });
    const { user } = await renderAuthenticatedApp({ sessionOverrides: { perfilId: 5, perfilNome: 'SuperAdministrador' } });
    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /^notificações/i })).toHaveTextContent('1'));
    await user.click(screen.getByRole('button', { name: /^notificações/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Notificações' });
    expect(within(dialog).getByText('Dra. Ana (Clínica Beta) enviou uma dúvida sobre "Erro ao salvar"')).toBeInTheDocument();
    expect(within(dialog).getByText('Clínica: Clínica Beta')).toBeInTheDocument();
    expect(api.markPlatformNotificationsAsRead).toHaveBeenCalledWith('jwt-token');
  });

  it('não consulta avisos da plataforma para quem não é SuperAdmin', async () => {
    await renderAuthenticatedApp();
    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    expect(api.getPlatformNotifications).not.toHaveBeenCalled();
  });

  it('redireciona medico que tenta acessar usuarios pela URL', async () => {
    await renderAuthenticatedApp({
      initialPath: '/usuarios',
      sessionOverrides: {
        perfilId: 2,
        perfilNome: 'Medicos',
        nome: 'Dra. Ana',
      },
    });

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/dashboard');
    });
    expect(api.getUsers).not.toHaveBeenCalled();
  });

  it('alterna tema claro e escuro', async () => {
    const { user } = await renderAuthenticatedApp();

    expect(await screen.findByRole('heading', { name: 'Painel inicial' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    await user.click(screen.getByRole('button', { name: /^opções$/i }));
    expect(await screen.findByRole('heading', { name: 'Opções', level: 1 })).toBeInTheDocument();
    // A página de Opções carrega sob demanda; espera terminar antes de abrir o menu do topo.
    expect(await screen.findByRole('group', { name: 'Tema do sistema' })).toBeInTheDocument();

    await chooseInAppearanceMenu(user, 'Claro');

    expect(document.documentElement).not.toHaveAttribute('data-theme');
    await waitFor(async () => {
      if (!screen.queryByRole('group', { name: 'Visual do sistema' })) await user.click(screen.getByRole('button', { name: 'Visual do sistema' }));
      expect(within(screen.getByRole('group', { name: 'Visual do sistema' })).getByRole('button', { name: 'Escuro' })).toHaveAttribute('aria-pressed', 'false');
    });
  });
});

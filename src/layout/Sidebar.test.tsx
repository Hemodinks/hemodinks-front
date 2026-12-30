import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { mockSession } from '../test/appTestData';
import { Sidebar } from './Sidebar';

function createProps(overrides: Partial<ComponentProps<typeof Sidebar>> = {}): ComponentProps<typeof Sidebar> {
  return {
    session: mockSession(),
    activeView: 'dashboard',
    currentUserProfile: 'Administrador',
    clinicName: 'Clínica Hemodinks',
    canAccessDashboard: true,
    canAccessPatients: true,
    canAccessUsers: true,
    canEditOwnUser: false,
    canAccessBilling: true,
    canAccessMedicalGroups: true,
    canAccessSettings: true,
    canAccessAgenda: true,
    canAccessClinics: false,
    usersCount: 3,
    pacientesCount: 5,
    medicalGroupsCount: 2,
    pendingPaymentsCount: 7,
    unreadAgendaNotificationCount: 1,
    onOpenDashboard: vi.fn(),
    onOpenUsersList: vi.fn(),
    onOpenMyProfile: vi.fn(),
    onOpenPatientsList: vi.fn(),
    onOpenBilling: vi.fn(),
    onOpenBillingHistory: vi.fn(),
    onOpenReports: vi.fn(),
    onOpenTutorials: vi.fn(),
    onOpenMedicalGroups: vi.fn(),
    onOpenAgenda: vi.fn(),
    onOpenSettings: vi.fn(),
    onOpenClinics: vi.fn(),
    ...overrides,
  };
}

describe('menu lateral de faturamento', () => {
  it('abre e fecha os submenus pelo botão principal e mantém o contador', async () => {
    const user = userEvent.setup();
    render(<Sidebar {...createProps()} />);

    const toggle = screen.getByRole('button', { name: /^Faturamento/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('7');
    expect(screen.queryByRole('button', { name: 'Gestão de faturamento' })).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('group', { name: 'Opções de faturamento' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Gestão de faturamento' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Histórico' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Relatórios' })).toBeVisible();
    const reports = screen.getByRole('button', { name: 'Relatórios' });
    const history = screen.getByRole('button', { name: 'Histórico' });
    expect(reports.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre automaticamente e destaca o módulo e o submenu da rota atual', async () => {
    const onOpenReports = vi.fn();
    const { rerender } = render(<Sidebar {...createProps({ onOpenReports })} />);

    rerender(<Sidebar {...createProps({ activeView: 'reports', onOpenReports })} />);

    const toggle = screen.getByRole('button', { name: /^Faturamento/ });
    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'true'));
    expect(toggle).toHaveClass('active');

    const reports = screen.getByRole('button', { name: 'Relatórios' });
    expect(reports).toHaveAttribute('aria-current', 'page');
    expect(reports).toHaveClass('active');

    await userEvent.click(reports);
    expect(onOpenReports).toHaveBeenCalledOnce();
  });

  it('aplica a mesma autorização da gestão de faturamento aos relatórios', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Sidebar {...createProps({ canAccessBilling: true })} />);

    await user.click(screen.getByRole('button', { name: /^Faturamento/ }));
    expect(screen.getByRole('button', { name: 'Gestão de faturamento' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Histórico' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Relatórios' })).toBeVisible();

    rerender(<Sidebar {...createProps({ canAccessBilling: false })} />);
    expect(screen.queryByRole('button', { name: /^Faturamento/ })).not.toBeInTheDocument();
  });
});

describe('menu de tutoriais interativos', () => {
  it('abre a biblioteca e identifica a rota ativa', async () => {
    const onOpenTutorials = vi.fn();
    render(<Sidebar {...createProps({ activeView: 'tutorials', onOpenTutorials })} />);

    const tutorials = screen.getByRole('button', { name: 'Tutoriais interativos' });
    expect(tutorials).toHaveAttribute('aria-current', 'page');
    await userEvent.click(tutorials);
    expect(onOpenTutorials).toHaveBeenCalledOnce();
  });
});

describe('menu lateral de pacientes', () => {
  it('administrador vê Pacientes - Cirurgias como accordion com Cadastro de Pacientes e Auditoria', async () => {
    const user = userEvent.setup();
    const onOpenPatientsList = vi.fn();
    const onOpenPatientAudit = vi.fn();
    render(<Sidebar {...createProps({ canAccessPatientAudit: true, onOpenPatientsList, onOpenPatientAudit })} />);

    const toggle = screen.getByRole('button', { name: /^pacientes - cirurgias/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(onOpenPatientsList).not.toHaveBeenCalled();

    const group = screen.getByRole('group', { name: 'Opções de pacientes' });
    const [cadastro, auditoria] = Array.from(group.querySelectorAll('button'));
    expect(cadastro).toHaveTextContent('Cadastro de Pacientes');
    expect(cadastro).toHaveTextContent('5');
    expect(auditoria).toHaveTextContent('Auditoria');
    await user.click(cadastro);
    await user.click(auditoria);
    expect(onOpenPatientsList).toHaveBeenCalledOnce();
    expect(onOpenPatientAudit).toHaveBeenCalledOnce();
  });

  it('abre o accordion na tela de auditoria e mantém botão simples para quem não vê a auditoria', () => {
    const { unmount } = render(<Sidebar {...createProps({ canAccessPatientAudit: true, activeView: 'patientAudit' })} />);
    expect(screen.getByRole('button', { name: /^pacientes - cirurgias/i })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Auditoria' })).toHaveAttribute('aria-current', 'page');
    unmount();

    render(<Sidebar {...createProps({ canAccessPatientAudit: false })} />);
    const patients = screen.getByRole('button', { name: /^pacientes - cirurgias/i });
    expect(patients).not.toHaveAttribute('aria-expanded');
    expect(screen.queryByRole('button', { name: 'Auditoria' })).not.toBeInTheDocument();
  });
});

describe('menu lateral recolhível (desktop)', () => {
  it('sem o controle de recolher (gaveta do mobile) não mostra o botão nem recolhe', () => {
    render(<Sidebar {...createProps()} />);

    expect(screen.queryByRole('button', { name: /Recolher menu|Expandir menu/ })).not.toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Menu da clínica' })).not.toHaveClass('is-collapsed');
    expect(screen.getByRole('button', { name: /^Pacientes/ })).not.toHaveAttribute('title');
  });

  it('começa expandido e, recolhido, mantém os nomes acessíveis e mostra a dica com o nome', async () => {
    const user = userEvent.setup();
    const onToggleCollapsed = vi.fn();
    const onOpenPatientsList = vi.fn();
    const { rerender } = render(<Sidebar {...createProps({ onToggleCollapsed, onOpenPatientsList })} />);

    await user.click(screen.getByRole('button', { name: 'Recolher menu' }));
    expect(onToggleCollapsed).toHaveBeenCalledTimes(1);

    rerender(<Sidebar {...createProps({ collapsed: true, onToggleCollapsed, onOpenPatientsList })} />);
    expect(screen.getByRole('complementary', { name: 'Menu da clínica' })).toHaveClass('is-collapsed');
    const patients = screen.getByRole('button', { name: /^Pacientes/ });
    expect(patients).toHaveAttribute('title', 'Pacientes - Cirurgias');
    await user.click(patients);
    expect(onOpenPatientsList).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Expandir menu' })).toBeInTheDocument();
  });

  it('recolhido, mostra os subitens dos grupos sem repetir o ícone do grupo e limita o selo a 99+', () => {
    render(<Sidebar {...createProps({ collapsed: true, onToggleCollapsed: vi.fn(), canAccessPatientAudit: true, onOpenPatientAudit: vi.fn(), pacientesCount: 209 })} />);
    expect(screen.queryByRole('button', { name: /^Faturamento/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pacientes - Cirurgias/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Opções de pacientes' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Opções de faturamento' })).toBeVisible();
    expect(screen.getByRole('button', { name: /^Cadastro de Pacientes/ })).toHaveTextContent('99+');
    expect(screen.getByRole('button', { name: /^Gestão de faturamento/ })).toHaveTextContent('7');
  });
});

describe('menu lateral de Opções', () => {
  const sessionWith = (perfilId: number) => ({ ...mockSession(), user: { ...mockSession().user, perfilId } });

  it('Administrador vê Opções como grupo com as seções agrupadas e abre a seção escolhida', async () => {
    const user = userEvent.setup();
    const onOpenSettingsSection = vi.fn();
    const onOpenSettings = vi.fn();
    render(<Sidebar {...createProps({ session: sessionWith(1), onOpenSettings, onOpenSettingsSection })} />);

    const toggle = screen.getByRole('button', { name: /^Opções/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Fora de Opções, abre o submenu e a página (Configurações).
    await user.click(toggle);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    const submenu = screen.getByRole('group', { name: 'Seções de opções' });
    expect(submenu).toBeVisible();
    expect(submenu).toHaveTextContent(/Geral.*Configurações.*Convênios.*Segurança e auditoria.*Auditoria.*Envios/);
    expect(submenu).not.toHaveTextContent('Plataforma');
    expect(screen.queryByRole('button', { name: 'Sessões ativas' })).not.toBeInTheDocument();
    // Nome curto na tela e completo no nome acessível.
    const audit = screen.getByRole('button', { name: 'Auditoria de configurações' });
    expect(audit).toHaveTextContent(/^Auditoria$/);
    await user.click(screen.getByRole('button', { name: 'Envios de e-mail e notificações' }));
    expect(onOpenSettingsSection).toHaveBeenCalledWith('envios');
  });

  it('em Opções abre sozinho e marca a seção atual; ali o botão só fecha o submenu; SuperAdmin vê Plataforma', async () => {
    const user = userEvent.setup();
    const onOpenSettings = vi.fn();
    render(<Sidebar {...createProps({ session: sessionWith(5), activeView: 'settings', settingsSection: 'uso', onOpenSettings, onOpenSettingsSection: vi.fn() })} />);

    const toggle = screen.getByRole('button', { name: /^Opções/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Uso do sistema' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Configurações' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Sessões ativas' })).toBeVisible();
    // Cada seção com a sua cor do Visual do sistema, como os subitens de Faturamento.
    expect(screen.getByRole('button', { name: 'Uso do sistema' }).style.getPropertyValue('--side-nav-color')).toBe('var(--hue-indigo)');
    expect(screen.getByRole('button', { name: 'Convênios' }).style.getPropertyValue('--side-nav-color')).toBe('var(--amber)');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(onOpenSettings).not.toHaveBeenCalled();
  });

  it('perfil só com Configurações mantém Opções como botão simples', async () => {
    const user = userEvent.setup();
    const onOpenSettings = vi.fn();
    render(<Sidebar {...createProps({ session: sessionWith(2), onOpenSettings, onOpenSettingsSection: vi.fn() })} />);

    const options = screen.getByRole('button', { name: 'Opções' });
    expect(options).not.toHaveAttribute('aria-expanded');
    expect(screen.queryByRole('group', { name: 'Seções de opções' })).not.toBeInTheDocument();
    await user.click(options);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('recolhido mostra as seções direto, com a dica do nome completo', () => {
    render(<Sidebar {...createProps({ session: sessionWith(1), collapsed: true, onToggleCollapsed: vi.fn(), onOpenSettingsSection: vi.fn() })} />);

    expect(screen.queryByRole('button', { name: /^Opções/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Seções de opções' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Eventos de segurança' })).toHaveAttribute('title', 'Eventos de segurança');
  });
});

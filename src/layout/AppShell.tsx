import { lazy, type ReactNode, Suspense, useCallback, useEffect, useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { resolveOptionsSection, type OptionsSectionId } from '../features/settings/optionsSections';
import type { AppView, BreadcrumbItem, Theme } from '../appTypes';
import type { AuthSession, Convenio, MedicalUserOption, OpmeFornecedor } from '../types';
import { LoadingOverlay } from '../shared/components/LoadingOverlay';
import { useDelayedLoading } from '../shared/hooks/useDelayedLoading';
import {
  CONVENIOS_DATALIST_ID,
  formatPersonName,
  MEDICAL_USERS_DATALIST_ID,
  OPME_FORNECEDORES_DATALIST_ID,
} from '../shared/utils/formatters';
import { Sidebar } from './Sidebar';
import { NavigationDrawer } from './NavigationDrawer';
import { Topbar } from './Topbar';
import { ContextualTools } from './ContextualTools';
import { LegalFooter } from '../features/legal/LegalFooter';
import { PATIENT_PROFILE_ID } from '../shared/utils/formatterConstants';
import { buildCommandPaletteModules } from './commandPaletteModules';
import './styles/app-shell-modes.css';

// Busca rápida (Ctrl+K / ⌘K): componente e CSS sob demanda, só ao abrir.
const CommandPalette = lazy(() => import('./CommandPalette').then((module) => ({ default: module.CommandPalette })));
const SupportMessageDialog = lazy(() => import('../features/support/SupportMessageDialog')
  .then((module) => ({ default: module.SupportMessageDialog })));

type AppShellProps = {
  children: ReactNode;
  banner?: ReactNode;
  modals?: ReactNode;
  session: AuthSession;
  isBusy: boolean;
  appTitle: string;
  companyName: string;
  companyPhoto?: string | null;
  activeView: AppView;
  breadcrumbItems: BreadcrumbItem[];
  notificationsOpen: boolean;
  notificationCount: number;
  theme: Theme;
  currentUserProfile: string;
  canAccessDashboard: boolean;
  canAccessPatients: boolean;
  canAccessPatientAudit: boolean;
  canAccessUsers: boolean;
  canEditOwnUser: boolean;
  canAccessBilling: boolean;
  canAccessMedicalGroups: boolean;
  canAccessSettings: boolean;
  canAccessAgenda: boolean;
  canAccessClinics: boolean;
  usersCount: number;
  activeUsersCount?: number;
  pacientesCount: number;
  medicalGroupsCount: number;
  pendingPaymentsCount: number;
  unreadAgendaNotificationCount: number;
  medicalUsers: MedicalUserOption[];
  convenios: Convenio[];
  opmeFornecedores: OpmeFornecedor[];
  onToggleNotifications: () => void;
  onThemeToggle: () => void;
  onLogout: () => void;
  onOpenDashboard: () => void;
  onOpenUsersList: () => void;
  onOpenMyProfile: () => void;
  onOpenPatientsList: () => void;
  onOpenPatientAudit: () => void;
  onOpenBilling: () => void;
  onOpenBillingHistory: () => void;
  onOpenReports: () => void;
  onOpenTutorials: () => void;
  onOpenMedicalGroups: () => void;
  onOpenAgenda: () => void;
  onOpenSettings: () => void;
  onOpenSettingsSection?: (section: OptionsSectionId) => void;
  onOpenClinics: () => void;
  /** Abre a ficha do paciente pela busca rápida (só para quem acessa Pacientes). */
  onOpenPatient?: (id: number) => void;
};

export function AppShell({
  children,
  banner,
  modals,
  session,
  isBusy,
  appTitle,
  companyName,
  companyPhoto,
  activeView,
  breadcrumbItems,
  notificationsOpen,
  notificationCount,
  theme,
  currentUserProfile,
  canAccessDashboard,
  canAccessPatients,
  canAccessPatientAudit,
  canAccessUsers,
  canEditOwnUser,
  canAccessBilling,
  canAccessMedicalGroups,
  canAccessSettings,
  canAccessAgenda,
  canAccessClinics,
  usersCount,
  activeUsersCount,
  pacientesCount,
  medicalGroupsCount,
  pendingPaymentsCount,
  unreadAgendaNotificationCount,
  medicalUsers,
  convenios,
  opmeFornecedores,
  onToggleNotifications,
  onThemeToggle,
  onLogout,
  onOpenDashboard,
  onOpenUsersList,
  onOpenMyProfile,
  onOpenPatientsList,
  onOpenPatientAudit,
  onOpenBilling,
  onOpenBillingHistory,
  onOpenReports,
  onOpenTutorials,
  onOpenMedicalGroups,
  onOpenAgenda,
  onOpenSettings,
  onOpenSettingsSection,
  onOpenClinics,
  onOpenPatient,
}: AppShellProps) {
  const location = useLocation();
  const settingsSection = activeView === 'settings' ? resolveOptionsSection(location.search, session.user.perfilId) : undefined;
  const activeQueries = useIsFetching();
  const isSlowQuery = useDelayedLoading(activeQueries > 0);

  const [navigationOpen, setNavigationOpen] = useState(false);
  const closeNavigation = useCallback(() => setNavigationOpen(false), []);
  // Menu fixo do desktop: começa sempre expandido; recolhido, mostra só os ícones. Não é persistido.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const toggleSidebarCollapsed = useCallback(() => setSidebarCollapsed((current) => !current), []);
  // "Deixe sua mensagem": fora da gaveta do celular (fecha a gaveta antes) para não empilhar janelas. Paciente usa só o email.
  const [supportMessageOpen, setSupportMessageOpen] = useState(false);
  const openSupportMessage = session.user.perfilId === PATIENT_PROFILE_ID ? undefined : () => {
    setNavigationOpen(false);
    setSupportMessageOpen(true);
  };
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setNavigationOpen(false);
      setPaletteOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const paletteModules = paletteOpen ? buildCommandPaletteModules(
    { canAccessDashboard, canAccessPatients, canAccessPatientAudit, canAccessUsers, canEditOwnUser, canAccessBilling, canAccessMedicalGroups, canAccessAgenda, canAccessClinics, canAccessSettings },
    { onOpenDashboard, onOpenPatientsList, onOpenPatientAudit, onOpenBilling, onOpenReports, onOpenBillingHistory, onOpenMedicalGroups, onOpenAgenda, onOpenUsersList, onOpenMyProfile, onOpenClinics, onOpenSettings, onOpenTutorials },
  ) : [];
  const renderSidebar = (desktop: boolean) => (
        <Sidebar
          collapsed={desktop && sidebarCollapsed}
          onToggleCollapsed={desktop ? toggleSidebarCollapsed : undefined}
          session={session}
          activeView={activeView}
          currentUserProfile={currentUserProfile}
          clinicName={companyName}
          canAccessDashboard={canAccessDashboard}
          canAccessPatients={canAccessPatients}
          canAccessPatientAudit={canAccessPatientAudit}
          canAccessUsers={canAccessUsers}
          canEditOwnUser={canEditOwnUser}
          canAccessBilling={canAccessBilling}
          canAccessMedicalGroups={canAccessMedicalGroups}
          canAccessSettings={canAccessSettings}
          canAccessAgenda={canAccessAgenda}
          canAccessClinics={canAccessClinics}
          usersCount={usersCount}
          activeUsersCount={activeUsersCount}
          pacientesCount={pacientesCount}
          medicalGroupsCount={medicalGroupsCount}
          pendingPaymentsCount={pendingPaymentsCount}
          unreadAgendaNotificationCount={unreadAgendaNotificationCount}
          onOpenDashboard={onOpenDashboard}
          onOpenUsersList={onOpenUsersList}
          onOpenMyProfile={onOpenMyProfile}
          onOpenPatientsList={onOpenPatientsList}
          onOpenPatientAudit={onOpenPatientAudit}
          onOpenBilling={onOpenBilling}
          onOpenBillingHistory={onOpenBillingHistory}
          onOpenReports={onOpenReports}
          onOpenTutorials={onOpenTutorials}
          onOpenMedicalGroups={onOpenMedicalGroups}
          onOpenAgenda={onOpenAgenda}
          onOpenSettings={onOpenSettings}
          settingsSection={settingsSection}
          onOpenSettingsSection={onOpenSettingsSection}
          onOpenClinics={onOpenClinics}
          onOpenSupportMessage={openSupportMessage}
        />
  );

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''}`}>
      <LoadingOverlay active={isBusy || isSlowQuery} message={isBusy ? undefined : 'Carregando informações da clínica…'} />
      <datalist id={MEDICAL_USERS_DATALIST_ID}>
        {medicalUsers.map((user) => (
          <option key={user.id} value={formatPersonName(user.nome)} />
        ))}
      </datalist>
      <datalist id={CONVENIOS_DATALIST_ID}>
        {convenios.map((convenio) => (
          <option key={convenio.idConvenio} value={convenio.descricaoConvenio} />
        ))}
      </datalist>
      <datalist id={OPME_FORNECEDORES_DATALIST_ID}>
        {opmeFornecedores.map((fornecedor) => (
          <option key={fornecedor.idFornecedor} value={fornecedor.fornecedor} />
        ))}
      </datalist>

      <div className="app-frame" inert={navigationOpen || undefined}>
      <Topbar
        onOpenNavigation={() => setNavigationOpen(true)}
        navigationOpen={navigationOpen}
        appTitle={appTitle}
        companyName={companyName}
        companyPhoto={companyPhoto}
        session={session}
        breadcrumbItems={breadcrumbItems}
        notificationsOpen={notificationsOpen}
        notificationCount={notificationCount}
        theme={theme}
        onToggleNotifications={onToggleNotifications}
        onThemeToggle={onThemeToggle}
        onLogout={onLogout}
      />

      <div className="app-tools-layout">
      <div className="app-tools-content">
      {banner && <div className="app-banner-shell">{banner}</div>}

      <div className={`app-layout ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''}`}>
        <div className="app-navigation-slot">{!navigationOpen && renderSidebar(true)}</div>

        <main id="main-content" className={`app-content ${activeView === 'dashboard' ? 'dashboard-content' : ''}`}>
          {children}
        </main>
      </div>

      <LegalFooter className="app-legal-footer" />
      </div>
      <ContextualTools activeView={activeView} />
      </div>
      </div>
      {navigationOpen && <NavigationDrawer onClose={closeNavigation}>{renderSidebar(false)}</NavigationDrawer>}

      {modals}
      {supportMessageOpen && (
        <Suspense fallback={null}>
          <SupportMessageDialog session={session} onClose={() => setSupportMessageOpen(false)} />
        </Suspense>
      )}
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette token={session.token} modules={paletteModules} onOpenPatient={canAccessPatients ? onOpenPatient : undefined} onClose={closePalette} />
        </Suspense>
      )}
    </div>
  );
}

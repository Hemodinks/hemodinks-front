import { Fragment, useId, useState } from 'react';
import { ChevronDown, Mail, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { CSSProperties } from 'react';
import { APP_MODULES } from '../shared/navigation/appModules';
import { SupportMenu } from '../shared/components/SupportMenu';
import type { AppView } from '../appTypes';
import type { AuthSession } from '../types';
import { getVisibleOptionsSections, groupOptionsSections, sendFailuresLabel, useSendFailures24h, type OptionsSectionId } from '../features/settings/optionsSections';
import './styles/sidebar-modes.css';

type SidebarProps = {
  session: AuthSession;
  activeView: AppView;
  currentUserProfile: string;
  clinicName: string;
  canAccessDashboard: boolean;
  canAccessPatients: boolean;
  canAccessPatientAudit?: boolean;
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
  onOpenDashboard: () => void;
  onOpenUsersList: () => void;
  onOpenMyProfile: () => void;
  onOpenPatientsList: () => void;
  onOpenPatientAudit?: () => void;
  onOpenBilling: () => void;
  onOpenBillingHistory: () => void;
  onOpenReports: () => void;
  onOpenTutorials: () => void;
  onOpenMedicalGroups: () => void;
  onOpenAgenda: () => void;
  onOpenSettings: () => void;
  /** Seção de Opções aberta (?aba=) e como abrir outra: com mais de uma seção visível, Opções vira um grupo com submenu. */
  settingsSection?: OptionsSectionId;
  onOpenSettingsSection?: (section: OptionsSectionId) => void;
  onOpenClinics: () => void;
  onOpenSupportMessage?: () => void;
  /** Só o menu fixo do desktop recebe: recolhido, mostra apenas os ícones. A gaveta do mobile não usa. */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
};

export function Sidebar({
  session,
  activeView,
  currentUserProfile,
  clinicName,
  canAccessDashboard,
  canAccessPatients,
  canAccessPatientAudit = false,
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
  settingsSection,
  onOpenSettingsSection,
  onOpenClinics,
  onOpenSupportMessage,
  collapsed = false,
  onToggleCollapsed,
}: SidebarProps) {
  // Recolhido, o texto some da tela (continua no nome acessível) e a dica mostra o nome do item.
  const tip = (label: string) => (collapsed ? label : undefined);
  // Recolhido, o selo do contador é pequeno: acima de 99 mostra "99+" (o número completo fica na tela do módulo).
  const badge = (count: number) => (collapsed && count > 99 ? '99+' : count);
  const billingSubmenuId = useId();
  const patientsSubmenuId = useId();
  const isPatientsModuleActive = activeView === 'patients' || activeView === 'patientAudit';
  const [isPatientsMenuOpen, setIsPatientsMenuOpen] = useState(isPatientsModuleActive);
  const isBillingModuleActive = activeView === 'billing' || activeView === 'billingHistory' || activeView === 'reports';
  const canAccessBillingModule = canAccessBilling;
  const [isBillingMenuOpen, setIsBillingMenuOpen] = useState(isBillingModuleActive);
  const settingsSubmenuId = useId();
  const isSettingsActive = activeView === 'settings';
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(isSettingsActive);
  const settingsSections = getVisibleOptionsSections(session.user.perfilId);
  const settingsGroups = groupOptionsSections(settingsSections);
  const hasSettingsSubmenu = Boolean(onOpenSettingsSection) && settingsSections.length > 1;
  const sendFailures24h = useSendFailures24h();

  // #292: entrar numa tela do faturamento abre o submenu na própria renderização.
  const [menuView, setMenuView] = useState(activeView);
  if (menuView !== activeView) {
    setMenuView(activeView);
    if (isBillingModuleActive) setIsBillingMenuOpen(true);
    if (isPatientsModuleActive) setIsPatientsMenuOpen(true);
    if (isSettingsActive) setIsSettingsMenuOpen(true);
  }

  return (
    <aside className={`sidebar-panel ${collapsed ? 'is-collapsed' : ''}`} aria-label="Menu da clínica">
      <div className="sidebar-card">
        {onToggleCollapsed && (
          <button
            type="button"
            className="sidebar-collapse-toggle"
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            title={collapsed ? 'Expandir menu' : 'Recolher menu'}
            onClick={onToggleCollapsed}
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        )}
        <div className="sidebar-clinic">
          <span className="eyebrow">Clínica atual</span>
          <strong>{clinicName}</strong>
          <span>{session.user.clinicaSlug}</span>
        </div>

        <nav className="side-nav" aria-label="Navegação principal">
          {(canAccessDashboard || canAccessPatients || canAccessBilling || canAccessMedicalGroups || canAccessAgenda) && <span className="side-nav-section">Operação</span>}
          {canAccessDashboard && (
            <button
              type="button"
              className={`side-nav-dashboard ${activeView === 'dashboard' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.dashboard.color } as CSSProperties}
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              title={tip(APP_MODULES.dashboard.navLabel)}
              onClick={onOpenDashboard}
            >
              <APP_MODULES.dashboard.icon size={18} />
              <span>{APP_MODULES.dashboard.navLabel}</span>
            </button>
          )}
          {canAccessPatients && canAccessPatientAudit && (
            <div className="side-nav-billing-group side-nav-patients-group">
              {/* Recolhido, o grupo não tem botão próprio: os subitens aparecem direto, cada um com seu ícone. */}
              {!collapsed && <button
                type="button"
                className={`side-nav-patients side-nav-billing-toggle ${isPatientsModuleActive ? 'active' : ''}`}
                style={{ '--side-nav-color': APP_MODULES.patients.color } as CSSProperties}
                aria-expanded={isPatientsMenuOpen}
                aria-controls={patientsSubmenuId}
                title={tip(APP_MODULES.patients.navLabel)}
                onClick={() => setIsPatientsMenuOpen((current) => !current)}
              >
                <APP_MODULES.patients.icon size={18} />
                <span>{APP_MODULES.patients.navLabel}</span>
                <ChevronDown className={`side-nav-chevron ${isPatientsMenuOpen ? 'is-open' : ''}`} size={17} aria-hidden="true" />
              </button>}
              <div id={patientsSubmenuId} className="side-nav-billing-submenu" role="group" aria-label="Opções de pacientes" hidden={!collapsed && !isPatientsMenuOpen}>
                <button
                  type="button"
                  className={`side-nav-patients side-nav-billing-subitem ${activeView === 'patients' ? 'active' : ''}`}
                  style={{ '--side-nav-color': APP_MODULES.patients.color } as CSSProperties}
                  aria-current={activeView === 'patients' ? 'page' : undefined}
                  title={tip('Cadastro de Pacientes')}
                  onClick={onOpenPatientsList}
                >
                  <APP_MODULES.patients.icon size={16} />
                  <span>Cadastro de Pacientes</span>
                  <span className="side-nav-count">{badge(pacientesCount)}</span>
                </button>
                <button
                  type="button"
                  className={`side-nav-patient-audit side-nav-billing-subitem ${activeView === 'patientAudit' ? 'active' : ''}`}
                  style={{ '--side-nav-color': APP_MODULES.patientAudit.color } as CSSProperties}
                  aria-current={activeView === 'patientAudit' ? 'page' : undefined}
                  title={tip(APP_MODULES.patientAudit.navLabel)}
                  onClick={onOpenPatientAudit}
                >
                  <APP_MODULES.patientAudit.icon size={16} />
                  <span>{APP_MODULES.patientAudit.navLabel}</span>
                </button>
              </div>
            </div>
          )}
          {canAccessPatients && !canAccessPatientAudit && (
            <button
              type="button"
              className={`side-nav-patients ${activeView === 'patients' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.patients.color } as CSSProperties}
              aria-current={activeView === 'patients' ? 'page' : undefined}
              title={tip(APP_MODULES.patients.navLabel)}
              onClick={onOpenPatientsList}
            >
              <APP_MODULES.patients.icon size={18} />
              <span>{APP_MODULES.patients.navLabel}</span>
              <span className="side-nav-count">{badge(pacientesCount)}</span>
            </button>
          )}
          {canAccessBillingModule && (
            <div className="side-nav-billing-group">
              {!collapsed && <button
                type="button"
                className={`side-nav-billing side-nav-billing-toggle ${isBillingModuleActive ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.billing.color } as CSSProperties}
                aria-expanded={isBillingMenuOpen}
                aria-controls={billingSubmenuId}
                title={tip(APP_MODULES.billing.navLabel)}
                onClick={() => setIsBillingMenuOpen((current) => !current)}
              >
                <APP_MODULES.billing.icon size={18} />
                <span>{APP_MODULES.billing.navLabel}</span>
                {pendingPaymentsCount > 0 && (
                  <span className="side-nav-count">{badge(pendingPaymentsCount)}</span>
                )}
                <ChevronDown className={`side-nav-chevron ${isBillingMenuOpen ? 'is-open' : ''}`} size={17} aria-hidden="true" />
              </button>}
              <div
                id={billingSubmenuId}
                className="side-nav-billing-submenu"
                role="group"
                aria-label="Opções de faturamento"
                hidden={!collapsed && !isBillingMenuOpen}
              >
                {canAccessBilling && (
                  <button
                    type="button"
                    className={`side-nav-billing side-nav-billing-subitem ${activeView === 'billing' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.billing.color } as CSSProperties}
                    aria-current={activeView === 'billing' ? 'page' : undefined}
                    title={tip('Gestão de faturamento')}
                    onClick={onOpenBilling}
                  >
                    <APP_MODULES.billing.icon size={16} />
                    <span>Gestão de faturamento</span>
                    {collapsed && pendingPaymentsCount > 0 && <span className="side-nav-count">{badge(pendingPaymentsCount)}</span>}
                  </button>
                )}
                {canAccessBilling && (
                  <button
                    type="button"
                    className={`side-nav-reports side-nav-billing-subitem ${activeView === 'reports' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.reports.color } as CSSProperties}
                    aria-current={activeView === 'reports' ? 'page' : undefined}
                    title={tip(APP_MODULES.reports.navLabel)}
                    onClick={onOpenReports}
                  >
                    <APP_MODULES.reports.icon size={16} />
                    <span>{APP_MODULES.reports.navLabel}</span>
                  </button>
                )}
                {canAccessBilling && (
                  <button
                    type="button"
                    className={`side-nav-billing-history side-nav-billing-subitem ${activeView === 'billingHistory' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.billingHistory.color } as CSSProperties}
                    aria-current={activeView === 'billingHistory' ? 'page' : undefined}
                    title={tip(APP_MODULES.billingHistory.navLabel)}
                    onClick={onOpenBillingHistory}
                  >
                    <APP_MODULES.billingHistory.icon size={16} />
                    <span>{APP_MODULES.billingHistory.navLabel}</span>
                  </button>
                )}
              </div>
            </div>
          )}
          {canAccessMedicalGroups && (
            <button
              type="button"
              className={`side-nav-medical-groups ${activeView === 'medicalGroups' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.medicalGroups.color } as CSSProperties}
              aria-current={activeView === 'medicalGroups' ? 'page' : undefined}
              title={tip(APP_MODULES.medicalGroups.navLabel)}
              onClick={onOpenMedicalGroups}
            >
              <APP_MODULES.medicalGroups.icon size={18} />
              <span>{APP_MODULES.medicalGroups.navLabel}</span>
              <span className="side-nav-count">{badge(medicalGroupsCount)}</span>
            </button>
          )}
          {canAccessAgenda && (
            <button
              type="button"
              className={`side-nav-agenda ${activeView === 'agenda' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.agenda.color } as CSSProperties}
              aria-current={activeView === 'agenda' ? 'page' : undefined}
              title={tip(APP_MODULES.agenda.navLabel)}
              onClick={onOpenAgenda}
            >
              <APP_MODULES.agenda.icon size={18} />
              <span>{APP_MODULES.agenda.navLabel}</span>
              {unreadAgendaNotificationCount > 0 && (
                <span className="side-nav-count">{badge(unreadAgendaNotificationCount)}</span>
              )}
            </button>
          )}
          {(canAccessUsers || canEditOwnUser || canAccessClinics || canAccessSettings) && <span className="side-nav-section">Administração e conta</span>}
          {canAccessUsers && (
            <button
              type="button"
              className={`side-nav-users ${activeView === 'users' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.users.color } as CSSProperties}
              aria-current={activeView === 'users' ? 'page' : undefined}
              title={tip(APP_MODULES.users.navLabel)}
              onClick={onOpenUsersList}
            >
              <APP_MODULES.users.icon size={18} />
              <span>{APP_MODULES.users.navLabel}</span>
              {/* O selo conta todos os cadastros; o cartão do painel, só os ativos. A dica explica a diferença. */}
              <span className="side-nav-count" title={activeUsersCount == null ? undefined : `${usersCount} cadastrados · ${activeUsersCount} ativos`}>{badge(usersCount)}</span>
            </button>
          )}
          {canEditOwnUser && (
            <button
              type="button"
              className={`side-nav-profile ${activeView === 'profile' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.profile.color } as CSSProperties}
              aria-current={activeView === 'profile' ? 'page' : undefined}
              title={tip(APP_MODULES.profile.navLabel)}
              onClick={onOpenMyProfile}
            >
              <APP_MODULES.profile.icon size={18} />
              <span>{APP_MODULES.profile.navLabel}</span>
            </button>
          )}
          {canAccessClinics && (
            <button
              type="button"
              className={`side-nav-clinics ${activeView === 'clinics' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.clinics.color } as CSSProperties}
              aria-current={activeView === 'clinics' ? 'page' : undefined}
              title={tip(APP_MODULES.clinics.navLabel)}
              onClick={onOpenClinics}
            >
              <APP_MODULES.clinics.icon size={18} />
              <span>{APP_MODULES.clinics.navLabel}</span>
            </button>
          )}
          {canAccessSettings && hasSettingsSubmenu && (
            <div className="side-nav-billing-group side-nav-settings-group">
              {!collapsed && <button
                type="button"
                className={`side-nav-settings side-nav-billing-toggle ${isSettingsActive ? 'active' : ''}`}
                style={{ '--side-nav-color': APP_MODULES.settings.color } as CSSProperties}
                aria-expanded={isSettingsMenuOpen}
                aria-controls={settingsSubmenuId}
                // Fora de Opções, o clique abre o submenu e já mostra Configurações (como antes do submenu); dentro, só abre e fecha.
                onClick={() => {
                  if (isSettingsActive) { setIsSettingsMenuOpen((current) => !current); return; }
                  setIsSettingsMenuOpen(true);
                  onOpenSettings();
                }}
              >
                <APP_MODULES.settings.icon size={18} />
                <span>{APP_MODULES.settings.navLabel}</span>
                {!isSettingsMenuOpen && sendFailures24h > 0 && <span className="side-nav-count side-nav-alert-count">{badge(sendFailures24h)}</span>}
                <ChevronDown className={`side-nav-chevron ${isSettingsMenuOpen ? 'is-open' : ''}`} size={17} aria-hidden="true" />
              </button>}
              <div id={settingsSubmenuId} className="side-nav-billing-submenu side-nav-settings-submenu" role="group" aria-label="Seções de opções" hidden={!collapsed && !isSettingsMenuOpen}>
                {settingsGroups.map(({ group, sections }) => (
                  <Fragment key={group}>
                    {/* Subtítulo só visual: o nome acessível de cada item já diz a seção. Recolhido, some com os textos. */}
                    {settingsGroups.length > 1 && <span className="side-nav-subgroup" aria-hidden="true">{group}</span>}
                    {sections.map((section) => {
                      const current = isSettingsActive && settingsSection === section.id;
                      const failures = section.id === 'envios' ? sendFailures24h : 0;
                      return (
                        <button
                          key={section.id}
                          type="button"
                          data-tour={`options-tab-${section.id}`}
                          className={`side-nav-settings side-nav-billing-subitem ${current ? 'active' : ''}`}
                          style={{ '--side-nav-color': APP_MODULES.settings.color } as CSSProperties}
                          aria-current={current ? 'page' : undefined}
                          aria-label={sendFailuresLabel(section.title, failures)}
                          title={collapsed || section.label !== section.title ? section.title : undefined}
                          onClick={() => onOpenSettingsSection?.(section.id)}
                        >
                          <section.icon size={16} aria-hidden="true" />
                          <span>{section.label}</span>
                          {failures > 0 && <span className="side-nav-count side-nav-alert-count" aria-hidden="true">{badge(failures)}</span>}
                        </button>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
          )}
          {canAccessSettings && !hasSettingsSubmenu && (
            <button
              type="button"
              className={`side-nav-settings ${activeView === 'settings' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.settings.color } as CSSProperties}
              aria-current={activeView === 'settings' ? 'page' : undefined}
              title={tip(APP_MODULES.settings.navLabel)}
              onClick={onOpenSettings}
            >
              <APP_MODULES.settings.icon size={18} />
              <span>{APP_MODULES.settings.navLabel}</span>
            </button>
          )}
          <span className="side-nav-section">Ajuda</span>
          <button
            type="button"
            className={`side-nav-tutorials ${activeView === 'tutorials' ? 'active' : ''}`}
              style={{ '--side-nav-color': APP_MODULES.tutorials.color } as CSSProperties}
            aria-current={activeView === 'tutorials' ? 'page' : undefined}
            title={tip(APP_MODULES.tutorials.navLabel)}
            onClick={onOpenTutorials}
          >
            <APP_MODULES.tutorials.icon size={18} />
            <span>{APP_MODULES.tutorials.navLabel}</span>
          </button>
          <SupportMenu
            triggerClassName="side-nav-support"
            dataTour="support-menu"
            placement="side"
            sideBoundary=".sidebar-card"
            triggerStyle={{ '--side-nav-color': APP_MODULES.tutorials.color } as CSSProperties}
            title={tip('Falar com o suporte')}
            trigger={<><Mail size={18} aria-hidden="true" /><span>Falar com o suporte</span></>}
            getContext={() => ({ screen: APP_MODULES[activeView].title, clinic: clinicName, profile: currentUserProfile })}
            onOpenTutorials={onOpenTutorials}
            onOpenMessageForm={onOpenSupportMessage}
          />
        </nav>
      </div>
    </aside>
  );
}

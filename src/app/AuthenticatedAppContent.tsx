import { CalculatorPreferenceProvider } from '../features/calculator/CalculatorPreferenceProvider';
import { ClockPreferenceProvider } from '../features/clock/ClockPreferenceProvider';
import { WeatherPreferenceProvider } from '../features/weather/WeatherPreferenceProvider';
import { NewsPreferenceProvider } from '../features/news/NewsPreferenceProvider';
import type { ReactNode } from 'react';
import type { AppView, ModuleMode, Theme } from '../appTypes';
import type { AuthSession, Paciente, SelectClinicResponse } from '../types';
import type { AppChromeState } from './useAppChrome';
import type { UsersDomainState } from '../features/users/useUsersDomain';
import type { PatientsDomainState } from '../features/patients/usePatientsDomain';
import type { MedicalGroupsDomainState } from '../features/medicalGroups/useMedicalGroupsDomain';
import { AppShell } from '../layout/AppShell';
import { API_ASSET_BASE_URL, formatProfileName } from '../shared/utils/formatters';
import { getAllowedTutorialIds } from '../features/tutorials/tutorialAccess';
import { canManageAgreedValues, canViewAgreedValues } from '../features/billing/agreedValue';
import { TutorialProvider } from '../features/tutorials/TutorialProvider';
import { useAppAccess } from './AppAccessContext';
import { AppMainContent } from './AppMainContent';
import { toSurgeryReadiness, toSurgicalBilling } from '../features/dashboard/surgicalBilling';
import { AppModals } from './AppModals';
import { buildBreadcrumbItems, getAppTitle } from './appViewMeta';
import { ClinicCnpjWarning } from '../features/clinics/ClinicCnpjWarning';
import { ConsolidationDatePendingWarning } from '../features/patients/ConsolidationDatePendingWarning';
import { useUsageTracking } from '../features/usage/useUsageTracking';
import type { OptionsSectionId } from '../features/settings/optionsSections';

type Navigation = {
  openDashboard: () => void; openUsersList: () => void; openMyProfile: () => void;
  openPatientsList: () => void; openPatientsListFromMenu: () => void; openPatientsWithConsolidationPending: () => void;
  openPatientAudit: () => void;
  openBilling: () => void; openBillingHistory: () => void; openReports: () => void; openTutorials: () => void;
  openMedicalGroups: () => void; openAgenda: () => void; openSettings: () => void; openClinics: () => void;
  openSettingsSection: (section: OptionsSectionId) => void;
  openCurrentClinic: () => void;
};
type SortHandlers = {
  handleUserSortChange: (field: string) => void;
  handlePacienteSortChange: (field: string) => void;
  handleMedicalGroupSortChange: (field: string) => void;
  handleCbhpmSortChange: (field: string) => void;
};

type Props = {
  session: AuthSession;
  activeView: AppView;
  moduleMode: ModuleMode;
  isBusy: boolean;
  theme: Theme;
  appChrome: AppChromeState;
  usersDomain: UsersDomainState;
  patientsDomain: PatientsDomainState;
  medicalGroupsDomain: MedicalGroupsDomainState;
  navigation: Navigation;
  sortHandlers: SortHandlers;
  confirmationDialog: ReactNode;
  onThemeToggle: () => void;
  onThemeChange: (theme: Theme) => void;
  onLogout: () => void;
  onClinicSelected: (result: SelectClinicResponse) => void;
};

export function AuthenticatedAppContent({ session, activeView, moduleMode, isBusy, theme, appChrome, usersDomain, patientsDomain, medicalGroupsDomain, navigation, sortHandlers, confirmationDialog, onThemeToggle, onThemeChange, onLogout, onClinicSelected }: Props) {
  const access = useAppAccess();
  useUsageTracking(session, activeView, moduleMode);
  const activeUsersCount = appChrome.dashboardSummary?.activeUsersCount ?? 0;
  const activePatientsCount = appChrome.dashboardSummary?.activePatientsCount ?? patientsDomain.pacientesTotalItems;
  const pendingPaymentsCount = appChrome.dashboardSummary?.pendingPaymentsCount ?? 0;
  const patientFilesCount = appChrome.dashboardSummary?.patientFilesCount ?? 0;
  const upcomingEventsCount = appChrome.dashboardSummary?.upcomingEventsCount ?? 0;
  const unreadAgendaNotificationCount = appChrome.dashboardSummary?.unreadAgendaNotificationCount ?? 0;
  const notificationCount = appChrome.notificationsOpen && appChrome.notifications.length
    ? appChrome.notifications.length
    : pendingPaymentsCount + upcomingEventsCount + (appChrome.dashboardSummary?.unreadObservationCount ?? 0) + unreadAgendaNotificationCount
      + appChrome.unreadPlatformNotificationCount;
  const usersCount = appChrome.dashboardSummary?.usersCount ?? usersDomain.usersTotalItems;
  const pacientesCount = appChrome.dashboardSummary?.pacientesCount ?? patientsDomain.pacientesTotalItems;
  const currentClinicPhoto = appChrome.systemSettings.fotoEmpresa && session.user.clinicaSlug
    ? `${API_ASSET_BASE_URL}/api/public/clinicas/${session.user.clinicaSlug}/foto`
    : null;
  const breadcrumbItems = buildBreadcrumbItems({
    activeView,
    moduleMode,
    editingId: usersDomain.editingId,
    editingPacienteId: patientsDomain.editingPacienteId,
    patientReadOnly: access.patientReadOnly,
    editingGroupId: medicalGroupsDomain.editingGroupId,
    openDashboard: navigation.openDashboard,
    openModuleByView: {
      dashboard: navigation.openDashboard, users: navigation.openUsersList, profile: navigation.openMyProfile,
      patients: navigation.openPatientsList, patientAudit: navigation.openPatientAudit,
      billing: navigation.openBilling, billingHistory: navigation.openBillingHistory,
      reports: navigation.openReports, tutorials: navigation.openTutorials, medicalGroups: navigation.openMedicalGroups,
      agenda: navigation.openAgenda, settings: navigation.openSettings, clinics: navigation.openClinics,
    },
  });
  const allowedTutorialIds = getAllowedTutorialIds({
    canAccessAgenda: access.canAccessAgenda, canAccessBilling: access.canAccessBilling, canAccessClinics: access.canAccessClinics,
    canAccessPatients: access.canAccessPatients, canAccessReports: access.canAccessReports, canAccessUsers: access.canAccessUsers,
    canAccessDashboard: access.canAccessDashboard, canEditPatients: access.canEditPatients, canImportPatients: access.canImportPatients,
    canManageClinicRules: access.isAdmin, canReconcileBilling: access.canAccessBilling && (access.isAdmin || access.isController),
    canManageAgreedValues: canManageAgreedValues(session.user.perfilId),
    canViewAgreedValues: access.canAccessBilling && canViewAgreedValues(session.user.perfilId),
    canAccessMedicalGroups: access.canAccessMedicalGroups, canAccessPatientAudit: access.canAccessPatientAudit,
    canManageOwnAccount: access.canAccessSettings && !access.isTeam, canEditOwnUser: access.canEditOwnUser,
    isAdmin: access.isAdmin, isSuperAdmin: access.isSuperAdmin,
  });

  return (
    <CalculatorPreferenceProvider session={session}>
    <ClockPreferenceProvider session={session}>
    <WeatherPreferenceProvider session={session}>
    <NewsPreferenceProvider session={session}>
    <TutorialProvider activeView={activeView} allowedTutorialIds={allowedTutorialIds} onOpenSettingsSection={navigation.openSettingsSection}>
      <AppShell
        banner={<div className="app-banner-stack">
          <ConsolidationDatePendingWarning session={session} onOpenPending={navigation.openPatientsWithConsolidationPending} />
          <ClinicCnpjWarning session={session} onUpdateClinic={navigation.openCurrentClinic} />
        </div>}
        session={session}
        isBusy={isBusy}
        appTitle={getAppTitle(activeView)}
        companyName={appChrome.companyName}
        companyPhoto={currentClinicPhoto}
        activeView={activeView}
        breadcrumbItems={breadcrumbItems}
        notificationsOpen={appChrome.notificationsOpen}
        notificationCount={notificationCount}
        theme={theme}
        currentUserProfile={formatProfileName(session.user.perfilId, session.user.perfilNome)}
        canAccessDashboard={access.canAccessDashboard}
        canAccessPatients={access.canAccessPatients}
        canAccessPatientAudit={access.canAccessPatientAudit}
        canAccessUsers={access.canAccessUsers}
        canEditOwnUser={access.canEditOwnUser}
        canAccessBilling={access.canAccessBilling}
        canAccessMedicalGroups={access.canAccessMedicalGroups}
        canAccessSettings={access.canAccessSettings}
        canAccessAgenda={access.canAccessAgenda}
        canAccessClinics={access.canAccessClinics}
        usersCount={usersCount}
        activeUsersCount={appChrome.dashboardSummary ? activeUsersCount : undefined}
        pacientesCount={pacientesCount}
        medicalGroupsCount={medicalGroupsDomain.medicalGroupsCount}
        pendingPaymentsCount={pendingPaymentsCount}
        unreadAgendaNotificationCount={unreadAgendaNotificationCount}
        medicalUsers={patientsDomain.medicalUsers}
        convenios={patientsDomain.convenios}
        opmeFornecedores={patientsDomain.opmeFornecedores}
        onToggleNotifications={() => void appChrome.handleToggleNotifications()}
        onThemeToggle={onThemeToggle}
        onLogout={onLogout}
        onOpenDashboard={navigation.openDashboard}
        onOpenUsersList={navigation.openUsersList}
        onOpenMyProfile={navigation.openMyProfile}
        onOpenPatientsList={navigation.openPatientsListFromMenu}
        onOpenPatientAudit={navigation.openPatientAudit}
        onOpenBilling={navigation.openBilling}
        onOpenBillingHistory={navigation.openBillingHistory}
        onOpenReports={navigation.openReports}
        onOpenTutorials={navigation.openTutorials}
        onOpenMedicalGroups={navigation.openMedicalGroups}
        onOpenAgenda={navigation.openAgenda}
        onOpenSettings={navigation.openSettings}
        onOpenSettingsSection={navigation.openSettingsSection}
        onOpenClinics={navigation.openClinics}
        onOpenPatient={(id) => patientsDomain.handleEditPaciente({ id } as Paciente)}
        modals={<AppModals
          session={session}
          companyName={appChrome.companyName}
          usersDomain={usersDomain}
          patientsDomain={patientsDomain}
          isAdmin={access.isAdmin}
          notificationsOpen={appChrome.notificationsOpen}
          notifications={appChrome.notifications}
          notificationsLoading={appChrome.notificationsLoading}
          notificationsError={appChrome.notificationsError}
          markedReadCount={appChrome.markedReadCount}
          onCloseNotifications={() => appChrome.setNotificationsOpen(false)}
          onOpenBilling={access.canAccessBilling ? navigation.openBilling : undefined}
          onOpenAgenda={access.canAccessAgenda ? navigation.openAgenda : undefined}
          onOpenPatient={access.canAccessPatients ? (id) => patientsDomain.handleEditPaciente({ id } as Paciente) : undefined}
          onOpenDashboard={navigation.openDashboard}
          onOpenObservation={(pacienteId) => { appChrome.setNotificationsOpen(false); void patientsDomain.handleOpenPacienteObservacoesById(pacienteId); }}
          onCbhpmSortChange={sortHandlers.handleCbhpmSortChange}
          onPasswordChanged={usersDomain.handlePasswordChanged}
          confirmationDialog={confirmationDialog}
        />}
      >
        <AppMainContent
          session={session}
          activeView={activeView}
          moduleMode={moduleMode}
          companyName={appChrome.companyName}
          counts={{ usersCount, pacientesCount, activeUsersCount, activePatientsCount, pendingPaymentsCount, patientFilesCount, upcomingEventsCount, unreadAgendaNotificationCount }}
          usersDomain={usersDomain}
          patientsDomain={patientsDomain}
          medicalGroupsDomain={medicalGroupsDomain}
          dashboardError={appChrome.dashboardError}
          dashboardLoading={appChrome.dashboardLoading}
          dashboardAvailable={Boolean(appChrome.dashboardSummary)}
          surgicalBilling={toSurgicalBilling(appChrome.dashboardSummary)}
          surgeryReadiness={toSurgeryReadiness(appChrome.dashboardSummary)}
          theme={theme}
          navigation={{
            openUsersList: navigation.openUsersList, openMyProfile: navigation.openMyProfile, openPatientsList: navigation.openPatientsList,
            openBilling: navigation.openBilling, openBillingHistory: navigation.openBillingHistory, openReports: navigation.openReports, openTutorials: navigation.openTutorials,
            openMedicalGroups: navigation.openMedicalGroups, openAgenda: navigation.openAgenda, openSettings: navigation.openSettings, openClinics: navigation.openClinics,
          }}
          sortHandlers={sortHandlers}
          onThemeChange={onThemeChange}
          onPasswordChanged={usersDomain.handlePasswordChanged}
          onClinicSelected={onClinicSelected}
        />
      </AppShell>
    </TutorialProvider>
    </NewsPreferenceProvider>
    </WeatherPreferenceProvider>
    </ClockPreferenceProvider>
    </CalculatorPreferenceProvider>
  );
}

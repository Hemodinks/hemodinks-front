import { Suspense } from 'react';
import type { IdentityChangedHandler } from '../shared/identityChange';
import type { AppView, ModuleMode, Theme } from '../appTypes';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import type { MedicalGroupsDomainState } from '../features/medicalGroups/useMedicalGroupsDomain';
import type { PatientsDomainState } from '../features/patients/usePatientsDomain';
import type { UsersDomainState } from '../features/users/useUsersDomain';
import type { AuthSession, DashboardSurgeryReadiness, DashboardSurgicalBilling, Paciente, SelectClinicResponse } from '../types';
import { setPendingAgendaPatient } from '../features/events/agendaPatientHandoff';
import { formatPersonName } from '../shared/utils/formatters';
import {
  AgendaPage,
  BillingPage,
  BillingHistoryPage,
  PatientAuditPage,
  ClinicsPage,
  MedicalGroupsPage,
  ModuleFallback,
  PatientsPage,
  ReportsPage,
  TutorialsPage,
  OptionsPage,
  UsersPage,
} from './lazyModules';
import { useAppAccess } from './AppAccessContext';

type DashboardCounts = {
  usersCount: number;
  pacientesCount: number;
  activeUsersCount: number;
  activePatientsCount: number;
  pendingPaymentsCount: number;
  patientFilesCount: number;
  upcomingEventsCount: number;
  unreadAgendaNotificationCount: number;
};

type NavigationActions = {
  openUsersList: () => void;
  openMyProfile: () => void;
  openPatientsList: () => void;
  openBilling: () => void;
  openBillingHistory?: () => void;
  openReports: () => void;
  openTutorials: () => void;
  openMedicalGroups: () => void;
  openAgenda: () => void;
  openSettings: () => void;
  openClinics: () => void;
};

type SortHandlers = {
  handleUserSortChange: (field: string) => void;
  handlePacienteSortChange: (field: string) => void;
  handleMedicalGroupSortChange: (field: string) => void;
};

type AppMainContentProps = {
  session: AuthSession;
  activeView: AppView;
  moduleMode: ModuleMode;
  companyName: string;
  counts: DashboardCounts;
  usersDomain: UsersDomainState;
  patientsDomain: PatientsDomainState;
  medicalGroupsDomain: MedicalGroupsDomainState;
  dashboardError: string;
  dashboardLoading?: boolean;
  dashboardAvailable?: boolean;
  surgicalBilling?: DashboardSurgicalBilling | null;
  surgeryReadiness?: DashboardSurgeryReadiness | null;
  theme: Theme;
  navigation: NavigationActions;
  sortHandlers: SortHandlers;
  onThemeChange: (theme: Theme) => void;
  onPasswordChanged: IdentityChangedHandler;
  onClinicSelected: (result: SelectClinicResponse) => void;
};

export function AppMainContent({
  session,
  activeView,
  moduleMode,
  companyName,
  counts,
  usersDomain,
  patientsDomain,
  medicalGroupsDomain,
  dashboardError,
  dashboardLoading,
  dashboardAvailable,
  surgicalBilling = null,
  surgeryReadiness = null,
  theme,
  navigation,
  sortHandlers,
  onThemeChange,
  onPasswordChanged,
  onClinicSelected,
}: AppMainContentProps) {
  const {
    canAccessPatients,
    canAccessUsers,
    canEditOwnUser,
    canAccessBilling,
    canAccessReports,
    canAccessMedicalGroups,
    canAccessAgenda,
    canAccessSettings,
    canCreatePatients,
    canImportPatients,
    canEditPatients,
    canDeletePatients,
    canManagePatientObservacoes,
    patientReadOnly,
    canSendPatientWhatsapp,
    isAdmin,
    isController,
    isSuperAdmin,
    isTeam,
    isMedical,
    canAccessClinics,
  } = useAppAccess();
  const {
    usersCount,
    pacientesCount,
    activeUsersCount,
    activePatientsCount,
    pendingPaymentsCount,
    patientFilesCount,
    upcomingEventsCount,
    unreadAgendaNotificationCount,
  } = counts;

  return (
    <Suspense fallback={<ModuleFallback />}>
      {activeView === 'dashboard' ? (
        <DashboardPage
          userName={session.user.nome}
          sessionToken={session.token}
          loading={dashboardLoading}
          summaryAvailable={dashboardAvailable}
          surgicalBilling={surgicalBilling}
          surgeryReadiness={surgeryReadiness}
          canCreatePatients={canCreatePatients}
          onNewPatient={patientsDomain.openNewPacienteForm}
          companyName={companyName}
          canAccessPatients={canAccessPatients}
          canAccessUsers={canAccessUsers}
          canEditOwnUser={canEditOwnUser}
          canAccessBilling={canAccessBilling}
          canAccessMedicalGroups={canAccessMedicalGroups}
          canAccessAgenda={canAccessAgenda}
          canAccessSettings={canAccessSettings}
          canAccessClinics={canAccessClinics}
          patientReadOnly={patientReadOnly}
          usersCount={usersCount}
          pacientesCount={pacientesCount}
          activeUsersCount={activeUsersCount}
          activePatientsCount={activePatientsCount}
          pendingPaymentsCount={pendingPaymentsCount}
          patientFilesCount={patientFilesCount}
          upcomingEventsCount={upcomingEventsCount}
          unreadAgendaNotificationCount={unreadAgendaNotificationCount}
          successMessage={usersDomain.successMessage}
          dashboardError={dashboardError}
          onOpenUsersList={navigation.openUsersList}
          onOpenMyProfile={navigation.openMyProfile}
          onOpenPatientsList={navigation.openPatientsList}
          onOpenBilling={navigation.openBilling}
          onOpenBillingHistory={navigation.openBillingHistory}
          onOpenTutorials={navigation.openTutorials}
          onOpenMedicalGroups={navigation.openMedicalGroups}
          onOpenAgenda={navigation.openAgenda}
          onOpenSettings={navigation.openSettings}
          onOpenClinics={navigation.openClinics}
          onOpenPatient={canAccessPatients ? (pacienteId) => patientsDomain.handleEditPaciente({ id: pacienteId } as Paciente) : undefined}
        />
      ) : activeView === 'users' || activeView === 'profile' ? (
        <UsersPage
          identitySession={session}
          onIdentityChanged={onPasswordChanged}
          moduleMode={moduleMode}
          canAccessUsers={canAccessUsers}
          canManageUsers={isAdmin}
          isSuperAdmin={isSuperAdmin}
          canUseUserForm={usersDomain.canUseUserForm}
          editingId={usersDomain.editingId}
          editingUserDetails={usersDomain.editingUserDetails}
          formData={usersDomain.formData}
          formError={usersDomain.formError}
          formLoading={usersDomain.formLoading}
          pendingUserFiles={usersDomain.pendingUserFiles}
          photoInputKey={usersDomain.photoInputKey}
          userFileInputKey={usersDomain.userFileInputKey}
          users={usersDomain.paginatedUsers}
          usersLoading={usersDomain.usersLoading}
          usersError={usersDomain.usersError}
          successMessage={usersDomain.successMessage}
          usersTotalItems={usersDomain.usersTotalItems}
          visibleStart={usersDomain.visibleStart}
          visibleEnd={usersDomain.visibleEnd}
          currentPage={usersDomain.currentPage}
          totalPages={usersDomain.totalPages}
          searchTerm={usersDomain.searchTerm}
          sortBy={usersDomain.sortBy}
          sortDirection={usersDomain.sortDirection}
          sessionToken={session.token}
          setFormData={usersDomain.setFormData}
          setSearchTerm={usersDomain.setSearchTerm}
          setCurrentPage={usersDomain.setCurrentPage}
          profileFilter={usersDomain.profileFilter}
          setProfileFilter={usersDomain.setProfileFilter}
          statusFilter={usersDomain.statusFilter}
          setStatusFilter={usersDomain.setStatusFilter}
          usersSummary={usersDomain.usersSummary}
          pageSize={usersDomain.pageSize}
          setPageSize={usersDomain.setPageSize}
          onSortChange={sortHandlers.handleUserSortChange}
          closeUserForm={usersDomain.closeUserForm}
          openNewUserForm={usersDomain.openNewUserForm}
          handleSubmitUser={usersDomain.handleSubmitUser}
          handleProfilePhotoChange={usersDomain.handleProfilePhotoChange}
          handleRemoveProfilePhoto={usersDomain.handleRemoveProfilePhoto}
          handleUserFilesChange={usersDomain.handleUserFilesChange}
          removePendingUserFile={usersDomain.removePendingUserFile}
          handleDeleteUserArquivo={usersDomain.handleDeleteUserArquivo}
          handleEditUser={usersDomain.handleEditUser}
          handleDeleteUser={usersDomain.handleDeleteUser}
          setSelectedInfoUser={usersDomain.setSelectedInfoUser}
          setSelectedContactUser={usersDomain.setSelectedContactUser}
          refreshUsers={usersDomain.refreshUsers}
        />
      ) : activeView === 'patients' ? (
        <PatientsPage
          onScheduleInAgenda={canAccessAgenda ? (paciente) => {
            setPendingAgendaPatient({ id: paciente.id, nome: formatPersonName(paciente.nomePaciente), procedimento: paciente.procedimento });
            navigation.openAgenda();
          } : undefined}
          canSendWhatsapp={canSendPatientWhatsapp}
          moduleMode={moduleMode}
          canCreatePatients={canCreatePatients}
          canImportPatients={canImportPatients}
          canEditPatients={canEditPatients}
          canDeletePatients={canDeletePatients}
          canManageObservacoes={canManagePatientObservacoes}
          patientReadOnly={patientReadOnly}
          editingPacienteId={patientsDomain.editingPacienteId}
          editingPaciente={patientsDomain.editingPaciente}
          pacienteFormData={patientsDomain.pacienteFormData}
          pacienteFormError={patientsDomain.pacienteFormError}
          pacienteFormLoading={patientsDomain.pacienteFormLoading}
          pendingPatientFiles={patientsDomain.pendingPatientFiles}
          patientFileInputKey={patientsDomain.patientFileInputKey}
          pacientes={patientsDomain.paginatedPacientes}
          pacientesLoading={patientsDomain.pacientesLoading}
          pacientesError={patientsDomain.pacientesError}
          pacienteSuccessMessage={patientsDomain.pacienteSuccessMessage}
          pacientesTotalItems={patientsDomain.pacientesTotalItems}
          pacienteVisibleStart={patientsDomain.pacienteVisibleStart}
          pacienteVisibleEnd={patientsDomain.pacienteVisibleEnd}
          pacienteCurrentPage={patientsDomain.pacienteCurrentPage}
          pacienteTotalPages={patientsDomain.pacienteTotalPages}
          pacienteSearchTerm={patientsDomain.pacienteSearchTerm}
          sortBy={patientsDomain.sortBy}
          sortDirection={patientsDomain.sortDirection}
          pacienteFilters={patientsDomain.pacienteFilters}
          pacienteExportLoading={patientsDomain.pacienteExportLoading}
          pacienteExportScope={patientsDomain.pacienteExportScope}
          hospitais={patientsDomain.hospitais}
          hospitaisError={patientsDomain.hospitaisError}
          medicalUsers={patientsDomain.medicalUsers}
          convenios={patientsDomain.convenios}
          conveniosError={patientsDomain.conveniosError}
          opmeFornecedores={patientsDomain.opmeFornecedores}
          opmeFornecedoresError={patientsDomain.opmeFornecedoresError}
          isAdmin={isAdmin}
          isTeam={isTeam}
          isMedical={isMedical}
          sessionToken={session.token}
          savedFiltersScope={`${session.user.clinicaId ?? 0}:${session.user.id}`}
          setPacienteFormData={patientsDomain.setPacienteFormData}
          setPacienteSearchTerm={patientsDomain.setPacienteSearchTerm}
          setPacienteFilters={patientsDomain.setPacienteFilters}
          setPacienteExportScope={patientsDomain.setPacienteExportScope}
          setPacienteCurrentPage={patientsDomain.setPacienteCurrentPage}
          onSortChange={sortHandlers.handlePacienteSortChange}
          closePacienteForm={patientsDomain.closePacienteForm}
          patientDraftRestored={patientsDomain.patientDraftRestored}
          discardPatientDraft={patientsDomain.discardPatientDraft}
          repeatNotCopied={patientsDomain.repeatNotCopied}
          handleRepetirCirurgia={canCreatePatients ? patientsDomain.handleRepetirCirurgia : undefined}
          openNewPacienteForm={patientsDomain.openNewPacienteForm}
          handleSubmitPaciente={patientsDomain.handleSubmitPaciente}
          handleOpenCbhpmModal={patientsDomain.handleOpenCbhpmModal}
          handleRemovePacienteProcedimento={patientsDomain.handleRemovePacienteProcedimento}
          handlePacienteFilesChange={patientsDomain.handlePacienteFilesChange}
          removePendingPatientFile={patientsDomain.removePendingPatientFile}
          handleDeletePacienteArquivo={patientsDomain.handleDeletePacienteArquivo}
          handleExportPacientes={patientsDomain.handleExportPacientes}
          companyName={companyName}
          handleEditPaciente={patientsDomain.handleEditPaciente}
          handleDeletePaciente={patientsDomain.handleDeletePaciente}
          handleReativarPaciente={patientsDomain.handleReativarPaciente}
          handleDeclinarCirurgia={patientsDomain.handleDeclinarCirurgia}
          handleDesfazerDeclinio={patientsDomain.handleDesfazerDeclinio}
          handleOpenPacienteFiles={patientsDomain.handleOpenPacienteFiles}
          handleOpenPacienteObservacoes={patientsDomain.handleOpenPacienteObservacoes}
          setSelectedPatientInfo={patientsDomain.setSelectedPatientInfo}
          clearPacienteFilters={patientsDomain.clearPacienteFilters}
          refreshPacientes={patientsDomain.refreshPacientes}
          showImportedPacientes={patientsDomain.showImportedPacientes}
        />
      ) : activeView === 'clinics' && canAccessClinics ? (
        <ClinicsPage session={session} onClinicSelected={onClinicSelected} />
      ) : activeView === 'billing' ? (
        <BillingPage
          session={session}
          medicalUsers={patientsDomain.medicalUsers}
          convenios={patientsDomain.convenios}
          isAdmin={isAdmin}
          isMedical={isMedical}
          canReconcile={isAdmin || isController}
        />
      ) : activeView === 'patientAudit' && isAdmin ? (
        <PatientAuditPage session={session} medicalUsers={patientsDomain.medicalUsers} convenios={patientsDomain.convenios} />
      ) : activeView === 'billingHistory' ? (
        <BillingHistoryPage
          session={session}
          medicalUsers={patientsDomain.medicalUsers}
          convenios={patientsDomain.convenios}
          isAdmin={isAdmin}
          isMedical={isMedical}
          canManageFiles={isAdmin || isController}
          companyName={companyName}
        />
      ) : activeView === 'reports' && canAccessReports ? (
        <ReportsPage session={session} companyName={companyName} isMedical={isMedical} />
      ) : activeView === 'tutorials' ? (
        <TutorialsPage />
      ) : activeView === 'medicalGroups' ? (
        <MedicalGroupsPage
          moduleMode={moduleMode}
          groups={medicalGroupsDomain.groups}
          groupsLoading={medicalGroupsDomain.groupsLoading}
          groupsError={medicalGroupsDomain.groupsError}
          successMessage={medicalGroupsDomain.successMessage}
          totalItems={medicalGroupsDomain.totalItems}
          visibleStart={medicalGroupsDomain.visibleStart}
          visibleEnd={medicalGroupsDomain.visibleEnd}
          currentPage={medicalGroupsDomain.currentPage}
          totalPages={medicalGroupsDomain.totalPages}
          searchTerm={medicalGroupsDomain.searchTerm}
          sortBy={medicalGroupsDomain.sortBy}
          sortDirection={medicalGroupsDomain.sortDirection}
          editingGroupId={medicalGroupsDomain.editingGroupId}
          formData={medicalGroupsDomain.formData}
          formError={medicalGroupsDomain.formError}
          formLoading={medicalGroupsDomain.formLoading}
          availableMedicalUsers={medicalGroupsDomain.availableMedicalUsers}
          setFormData={medicalGroupsDomain.setFormData}
          setSearchTerm={medicalGroupsDomain.setSearchTerm}
          setCurrentPage={medicalGroupsDomain.setCurrentPage}
          onSortChange={sortHandlers.handleMedicalGroupSortChange}
          onCloseForm={medicalGroupsDomain.closeMedicalGroupForm}
          onOpenNewForm={medicalGroupsDomain.openNewMedicalGroupForm}
          onSubmit={medicalGroupsDomain.handleSubmitMedicalGroup}
          onEditGroup={medicalGroupsDomain.handleEditMedicalGroup}
          onDeleteGroup={medicalGroupsDomain.handleDeleteMedicalGroup}
          onRefresh={() => {
            void medicalGroupsDomain.loadMedicalGroups(session.token, true);
          }}
        />
      ) : activeView === 'settings' ? (
        <OptionsPage
          session={session}
          theme={theme}
          onThemeChange={onThemeChange}
          onPasswordChanged={onPasswordChanged}
          companyName={companyName}
        />
      ) : (
        <AgendaPage
          session={session}
          isAdmin={isAdmin}
          isMedical={isMedical}
          canViewSurgeries={canAccessPatients}
          canSendWhatsapp={canSendPatientWhatsapp}
          onOpenPatient={canAccessPatients ? (pacienteId) => patientsDomain.handleEditPaciente({ id: pacienteId } as Paciente) : undefined}
        />
      )}
    </Suspense>
  );
}

import { type ReactNode, Suspense } from 'react';
import { ContactModal, InfoModal } from '../features/users/UserModals';
import type { PatientsDomainState } from '../features/patients/usePatientsDomain';
import type { UsersDomainState } from '../features/users/useUsersDomain';
import type { DashboardNotification, AuthSession } from '../types';
import {
  CbhpmLookupModal,
  NotificationsModal,
  PasswordModal,
  PatientFilesModal,
  PatientInfoModal,
  PatientObservacoesModal,
} from './lazyModules';

type AppModalsProps = {
  session: AuthSession;
  companyName: string;
  usersDomain: UsersDomainState;
  patientsDomain: PatientsDomainState;
  isAdmin: boolean;
  notificationsOpen: boolean;
  notifications: DashboardNotification[];
  notificationsLoading: boolean;
  notificationsError: string;
  markedReadCount: number;
  onCloseNotifications: () => void;
  onOpenObservation: (pacienteId: number) => void;
  onOpenBilling?: () => void;
  onOpenAgenda?: () => void;
  onOpenPatient?: (pacienteId: number) => void;
  onOpenDashboard?: () => void;
  onCbhpmSortChange: (field: string) => void;
  onPasswordChanged: (message: string) => void;
  confirmationDialog: ReactNode;
};

export function AppModals({
  session,
  companyName,
  usersDomain,
  patientsDomain,
  isAdmin,
  notificationsOpen,
  notifications,
  notificationsLoading,
  notificationsError,
  markedReadCount,
  onCloseNotifications,
  onOpenObservation,
  onOpenBilling,
  onOpenAgenda,
  onOpenPatient,
  onOpenDashboard,
  onCbhpmSortChange,
  onPasswordChanged,
  confirmationDialog,
}: AppModalsProps) {
  return (
    <Suspense fallback={null}>
      {usersDomain.selectedInfoUser && (
        <InfoModal user={usersDomain.selectedInfoUser} onClose={() => usersDomain.setSelectedInfoUser(null)} />
      )}

      {usersDomain.selectedContactUser && (
        <ContactModal user={usersDomain.selectedContactUser} onClose={() => usersDomain.setSelectedContactUser(null)} />
      )}

      {notificationsOpen && (
        <NotificationsModal
          notifications={notifications}
          loading={notificationsLoading}
          error={notificationsError}
          markedReadCount={markedReadCount}
          onOpenObservation={onOpenObservation}
          onOpenBilling={onOpenBilling}
          onOpenAgenda={onOpenAgenda}
          onOpenPatient={onOpenPatient}
          onOpenDashboard={onOpenDashboard}
          onClose={onCloseNotifications}
        />
      )}

      {patientsDomain.cbhpmModalOpen && (
        <CbhpmLookupModal
          items={patientsDomain.cbhpmItems}
          filters={patientsDomain.cbhpmFilters}
          isAdmin={isAdmin}
          canConsult={patientsDomain.canConsultCbhpm}
          loading={patientsDomain.cbhpmLoading}
          error={patientsDomain.cbhpmError}
          canSearch={patientsDomain.canSearchCbhpm}
          filterHint={patientsDomain.cbhpmFilterHint}
          currentPage={patientsDomain.cbhpmCurrentPage}
          totalPages={patientsDomain.cbhpmTotalPageCount}
          totalItems={patientsDomain.cbhpmTotalItems}
          visibleStart={patientsDomain.cbhpmVisibleStart}
          visibleEnd={patientsDomain.cbhpmVisibleEnd}
          sortBy={patientsDomain.cbhpmSortBy}
          sortDirection={patientsDomain.cbhpmSortDirection}
          onFiltersChange={patientsDomain.setCbhpmFilters}
          onPageChange={patientsDomain.setCbhpmCurrentPage}
          onSortChange={onCbhpmSortChange}
          onRefresh={patientsDomain.refreshCbhpm}
          onSelect={patientsDomain.handleSelectCbhpm}
          exportContext={{ sessionToken: session.token, companyName }}
          onClose={() => patientsDomain.setCbhpmModalOpen(false)}
        />
      )}

      {patientsDomain.selectedPatientInfo && (
        <PatientInfoModal paciente={patientsDomain.selectedPatientInfo} onClose={() => patientsDomain.setSelectedPatientInfo(null)} />
      )}

      {patientsDomain.selectedPatientFiles && (
        <PatientFilesModal
          paciente={patientsDomain.selectedPatientFiles}
          loading={patientsDomain.patientFilesModalLoading}
          error={patientsDomain.patientFilesModalError}
          sessionToken={session.token}
          onClose={patientsDomain.closePatientFilesModal}
        />
      )}

      {patientsDomain.selectedPatientObservacoes && (
        <PatientObservacoesModal
          paciente={patientsDomain.selectedPatientObservacoes}
          observacoes={patientsDomain.patientObservacoes}
          loading={patientsDomain.patientObservacoesLoading}
          saving={patientsDomain.patientObservacoesSaving}
          error={patientsDomain.patientObservacoesError}
          draft={patientsDomain.patientObservationDraft}
          replyTo={patientsDomain.patientObservationReplyTo}
          onDraftChange={patientsDomain.setPatientObservationDraft}
          onReplyToChange={patientsDomain.setPatientObservationReplyTo}
          onRefresh={() => void patientsDomain.handleOpenPacienteObservacoes(patientsDomain.selectedPatientObservacoes!)}
          onSubmit={() => void patientsDomain.handleSubmitPacienteObservacao()}
          onClose={patientsDomain.closePatientObservacoesModal}
        />
      )}

      {usersDomain.showPasswordModal && (
        <PasswordModal
          session={session}
          onChanged={onPasswordChanged}
          onClose={() => usersDomain.setShowPasswordModal(false)}
        />
      )}

      {confirmationDialog}
    </Suspense>
  );
}

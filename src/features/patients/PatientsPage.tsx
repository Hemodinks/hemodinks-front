import { type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import type { Convenio, Hospital, MedicalUserOption, OpmeFornecedor, Paciente, PacienteFormData } from '../../types';
import type { ModuleMode, PacienteExportFormat, PacienteExportScope, PacienteFilters } from '../../appTypes';
import { PatientForm } from './PatientForm';
import { PatientList } from './PatientList';
import './patients.css';

type PatientsPageProps = {
  moduleMode: ModuleMode;
  canCreatePatients: boolean;
  canImportPatients?: boolean;
  canEditPatients: boolean;
  canDeletePatients: boolean;
  canManageObservacoes: boolean;
  patientReadOnly: boolean;
  editingPacienteId: number | null;
  editingPaciente: Paciente | null;
  pacienteFormData: PacienteFormData;
  pacienteFormError: string;
  pacienteFormLoading: boolean;
  pendingPatientFiles: File[];
  patientFileInputKey: number;
  pacientes: Paciente[];
  pacientesLoading: boolean;
  pacientesError: string;
  pacienteSuccessMessage: string;
  pacientesTotalItems: number;
  pacienteVisibleStart: number;
  pacienteVisibleEnd: number;
  pacienteCurrentPage: number;
  pacienteTotalPages: number;
  pacienteSearchTerm: string;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  pacienteFilters: PacienteFilters;
  pacienteExportLoading: PacienteExportFormat | null;
  pacienteExportScope: PacienteExportScope;
  hospitais: Hospital[];
  hospitaisError: string;
  medicalUsers: MedicalUserOption[];
  convenios: Convenio[];
  conveniosError: string;
  opmeFornecedores: OpmeFornecedor[];
  opmeFornecedoresError: string;
  isAdmin: boolean;
  isTeam: boolean;
  isMedical: boolean;
  sessionToken: string;
  savedFiltersScope?: string;
  setPacienteFormData: Dispatch<SetStateAction<PacienteFormData>>;
  setPacienteSearchTerm: (value: string) => void;
  setPacienteFilters: Dispatch<SetStateAction<PacienteFilters>>;
  setPacienteExportScope: (scope: PacienteExportScope) => void;
  setPacienteCurrentPage: (page: number | ((current: number) => number)) => void;
  onSortChange: (field: string) => void;
  closePacienteForm: () => void;
  patientDraftRestored?: boolean;
  discardPatientDraft?: () => void;
  repeatNotCopied?: string[] | null;
  handleRepetirCirurgia?: (paciente: Paciente) => void;
  openNewPacienteForm: () => void;
  handleSubmitPaciente: (event: FormEvent<HTMLFormElement>) => void;
  handleOpenCbhpmModal: () => void;
  handleRemovePacienteProcedimento: (index: number) => void;
  handlePacienteFilesChange: (event: ChangeEvent<HTMLInputElement>) => void;
  removePendingPatientFile: (index: number) => void;
  handleDeletePacienteArquivo: (paciente: Paciente, arquivoId: number) => void | Promise<void>;
  handleExportPacientes: (format: PacienteExportFormat) => void | Promise<void>;
  companyName: string;
  onScheduleInAgenda?: (paciente: Paciente) => void;
  canSendWhatsapp?: boolean;
  handleEditPaciente: (paciente: Paciente) => void | Promise<void>;
  handleDeletePaciente: (paciente: Paciente) => void | Promise<void>;
  handleReativarPaciente: (paciente: Paciente) => void | Promise<void>;
  handleDeclinarCirurgia?: (paciente: Paciente) => void;
  handleDesfazerDeclinio?: (paciente: Paciente) => void;
  handleOpenPacienteFiles: (paciente: Paciente) => void | Promise<void>;
  handleOpenPacienteObservacoes: (paciente: Paciente) => void | Promise<void>;
  setSelectedPatientInfo: (paciente: Paciente) => void;
  clearPacienteFilters: () => void;
  refreshPacientes: () => void;
  showImportedPacientes: () => void;
};

export function PatientsPage({
  moduleMode,
  canCreatePatients,
  canImportPatients,
  canEditPatients,
  canDeletePatients,
  canManageObservacoes,
  patientReadOnly,
  editingPacienteId,
  editingPaciente,
  pacienteFormData,
  pacienteFormError,
  pacienteFormLoading,
  pendingPatientFiles,
  patientFileInputKey,
  pacientes,
  pacientesLoading,
  pacientesError,
  pacienteSuccessMessage,
  pacientesTotalItems,
  pacienteVisibleStart,
  pacienteVisibleEnd,
  pacienteCurrentPage,
  pacienteTotalPages,
  pacienteSearchTerm,
  sortBy,
  sortDirection,
  pacienteFilters,
  pacienteExportLoading,
  pacienteExportScope,
  hospitais,
  hospitaisError,
  medicalUsers,
  convenios,
  conveniosError,
  opmeFornecedores,
  opmeFornecedoresError,
  isAdmin,
  isTeam,
  isMedical,
  sessionToken,
  savedFiltersScope,
  setPacienteFormData,
  setPacienteSearchTerm,
  setPacienteFilters,
  setPacienteExportScope,
  setPacienteCurrentPage,
  onSortChange,
  closePacienteForm,
  patientDraftRestored = false,
  discardPatientDraft,
  repeatNotCopied,
  handleRepetirCirurgia,
  openNewPacienteForm,
  handleSubmitPaciente,
  handleOpenCbhpmModal,
  handleRemovePacienteProcedimento,
  handlePacienteFilesChange,
  removePendingPatientFile,
  handleDeletePacienteArquivo,
  handleExportPacientes,
  companyName,
  onScheduleInAgenda,
  canSendWhatsapp,
  handleEditPaciente,
  handleDeletePaciente,
  handleReativarPaciente,
  handleDeclinarCirurgia,
  handleDesfazerDeclinio,
  handleOpenPacienteFiles,
  handleOpenPacienteObservacoes,
  setSelectedPatientInfo,
  clearPacienteFilters,
  refreshPacientes,
  showImportedPacientes,
}: PatientsPageProps) {
  return (
    <section className="workspace patients-workspace" data-tour="patients-overview">
      {moduleMode === 'form' ? (
        <PatientForm
          canEditPatients={canEditPatients}
          editingPacienteId={editingPacienteId}
          editingPaciente={editingPaciente}
          patientReadOnly={patientReadOnly}
          pacienteFormData={pacienteFormData}
          pacienteFormError={pacienteFormError}
          pacienteFormLoading={pacienteFormLoading}
          pendingPatientFiles={pendingPatientFiles}
          patientFileInputKey={patientFileInputKey}
          sessionToken={sessionToken}
          hospitais={hospitais}
          hospitaisError={hospitaisError}
          medicalUsers={medicalUsers}
          convenios={convenios}
          conveniosError={conveniosError}
          opmeFornecedores={opmeFornecedores}
          opmeFornecedoresError={opmeFornecedoresError}
          isMedical={isMedical}
          setPacienteFormData={setPacienteFormData}
          onClose={closePacienteForm}
          draftRestored={patientDraftRestored}
          onDiscardDraft={discardPatientDraft}
          repeatNotCopied={repeatNotCopied}
          onRepeatSurgery={editingPaciente && handleRepetirCirurgia ? () => handleRepetirCirurgia(editingPaciente) : undefined}
          onDeclineSurgery={editingPaciente && canEditPatients && handleDeclinarCirurgia ? () => handleDeclinarCirurgia(editingPaciente) : undefined}
          onUndoSurgeryDecline={editingPaciente && canEditPatients && handleDesfazerDeclinio ? () => handleDesfazerDeclinio(editingPaciente) : undefined}
          onSubmit={handleSubmitPaciente}
          onOpenCbhpmModal={handleOpenCbhpmModal}
          onRemovePacienteProcedimento={handleRemovePacienteProcedimento}
          onPacienteFilesChange={handlePacienteFilesChange}
          onRemovePendingPatientFile={removePendingPatientFile}
          onDeletePacienteArquivo={handleDeletePacienteArquivo}
          onOpenPacienteObservacoes={editingPaciente ? () => void handleOpenPacienteObservacoes(editingPaciente) : undefined}
          canViewAudit={isAdmin}
          companyName={companyName}
          onScheduleInAgenda={editingPaciente && onScheduleInAgenda ? () => onScheduleInAgenda(editingPaciente) : undefined}
          canSendWhatsapp={canSendWhatsapp}
        />
      ) : (
        <PatientList
          pacientes={pacientes}
          pacientesLoading={pacientesLoading}
          pacientesError={pacientesError}
          pacienteSuccessMessage={pacienteSuccessMessage}
          pacientesTotalItems={pacientesTotalItems}
          pacienteVisibleStart={pacienteVisibleStart}
          pacienteVisibleEnd={pacienteVisibleEnd}
          pacienteCurrentPage={pacienteCurrentPage}
          pacienteTotalPages={pacienteTotalPages}
          pacienteSearchTerm={pacienteSearchTerm}
          sortBy={sortBy}
          sortDirection={sortDirection}
          pacienteFilters={pacienteFilters}
          pacienteExportLoading={pacienteExportLoading}
          pacienteExportScope={pacienteExportScope}
          sessionToken={sessionToken}
          savedFiltersScope={savedFiltersScope}
          canCreatePatients={canCreatePatients}
          canImportPatients={canImportPatients}
          canEditPatients={canEditPatients}
          canDeletePatients={canDeletePatients}
          canManageObservacoes={canManageObservacoes}
          patientReadOnly={patientReadOnly}
          isAdmin={isAdmin}
          isTeam={isTeam}
          medicalUsers={medicalUsers}
          convenios={convenios}
          onSearchChange={setPacienteSearchTerm}
          onFiltersChange={setPacienteFilters}
          onClearFilters={clearPacienteFilters}
          onExportScopeChange={setPacienteExportScope}
          onPageChange={setPacienteCurrentPage}
          onSortChange={onSortChange}
          onRefresh={refreshPacientes}
          onImported={showImportedPacientes}
          onOpenNewPacienteForm={openNewPacienteForm}
          onExportPacientes={handleExportPacientes}
          onEditPaciente={handleEditPaciente}
          onRepetirCirurgia={handleRepetirCirurgia}
          onDeletePaciente={handleDeletePaciente}
          onReativarPaciente={handleReativarPaciente}
          onOpenPacienteFiles={handleOpenPacienteFiles}
          onOpenPacienteObservacoes={handleOpenPacienteObservacoes}
          onSelectPatientInfo={setSelectedPatientInfo}
        />
      )}
    </section>
  );
}

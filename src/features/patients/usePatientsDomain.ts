import { useEffect, useState } from 'react';
import type { Paciente } from '../../types';
import { queryClient } from '../../queryClient';
import { queryKeys } from '../../shared/queryKeys';
import { emptyPacienteFilters } from './patientUtils';
import { useCbhpmLookup } from './useCbhpmLookup';
import { usePatientsDomainQueries } from './usePatientsDomainQueries';
import { usePatientExport } from './usePatientExport';
import { usePatientForm } from './usePatientForm';
import { usePatientList } from './usePatientList';
import { usePatientLookups } from './usePatientLookups';
import { usePatientObservacoes } from './usePatientObservacoes';
import type { UsePatientsDomainOptions } from './patientsDomainTypes';
import { usePatientFileActions } from './usePatientFileActions';
import { usePatientProcedureActions } from './usePatientProcedureActions';
import { usePatientPaginationGuards } from './usePatientPaginationGuards';
import { usePatientCrudActions } from './usePatientCrudActions';
import { useFormRouteSync, useRecordLoadError } from '../../shared/hooks/useFormRouteSync';
import { hasUnsavedPatientChanges } from './repeatSurgery';
import { useRepeatSurgery } from './useRepeatSurgery';
import { clearPatientDraft, loadPatientDraft, savePatientDraft } from './patientDraft';

export function usePatientsDomain({
  session,
  activeView,
  moduleMode,
  companyName,
  isAdmin,
  isMedical,
  canAccessPatients,
  canCreatePatients,
  canEditPatients,
  canDeletePatients,
  canConsultCbhpm,
  patientReadOnly,
  formRecordId,
  navigateToForm,
  navigateToView,
  loadDashboardSummary,
  confirmAction,
}: UsePatientsDomainOptions) {
  const patientList = usePatientList();
  const patientForm = usePatientForm(patientList.pacientes);
  const patientLookups = usePatientLookups();
  const cbhpmLookup = useCbhpmLookup();
  const [selectedPatientInfo, setSelectedPatientInfo] = useState<Paciente | null>(null);
  const [recordLoadError, setRecordLoadError] = useRecordLoadError(activeView === 'patients');
  // Rascunho do "Novo paciente" (#371), por clínica e usuário.
  const draftScope = session ? `${session.user.clinicaId ?? 'sem-clinica'}:${session.user.id}` : null;
  const [patientDraftActive, setPatientDraftActive] = useState(false);
  const [patientDraftRestored, setPatientDraftRestored] = useState(false);
  const isNewPatientForm = activeView === 'patients' && moduleMode === 'form' && formRecordId == null;

  const {
    pacientes,
    setPacientes,
    pacientesError,
    setPacientesError,
    setPacienteSuccessMessage,
    pacienteFilters,
    setPacienteFilters,
    setDebouncedPacienteFilters,
    pacienteCurrentPage,
    setPacienteCurrentPage,
    sortBy,
    setSortBy,
    sortDirection,
    setSortDirection,
    pacienteTotalPages,
    paginatedPacientes,
    resetPatientListState,
  } = patientList;
  const {
    pacienteFormData,
    editingPacienteId,
    setPacienteFormData,
    setEditingPacienteDetails,
    editingPaciente,
    setPacienteFormLoading,
    setPacienteFormError,
    setPendingPatientFiles,
    resetPacienteForm,
  } = patientForm;
  const {
    hospitais,
    opmeFornecedores,
    resetPatientLookups,
  } = patientLookups;
  const {
    setCbhpmModalOpen,
    applyCbhpmFiltersNow,
    cbhpmCurrentPage,
    setCbhpmCurrentPage,
    sortBy: cbhpmSortBy,
    setSortBy: setCbhpmSortBy,
    sortDirection: cbhpmSortDirection,
    setSortDirection: setCbhpmSortDirection,
    cbhpmTotalPageCount,
    setCbhpmError,
    resetCbhpmLookup,
  } = cbhpmLookup;

  const {
    cbhpmFilterHint,
    canSearchCbhpm,
    loadMedicalUsers,
    loadPacientes,
    loadCbhpm,
    loadHospitais,
    loadConvenios,
    loadOpmeFornecedores,
  } = usePatientsDomainQueries({
    session,
    activeView,
    moduleMode,
    canAccessPatients,
    canConsultCbhpm,
    patientReadOnly,
    patientList,
    patientLookups,
    cbhpmLookup,
  });
  const patientExport = usePatientExport({
    session,
    companyName,
    paginatedPacientes,
    pacienteFilters,
    sortBy,
    sortDirection,
    setPacientesError,
  });
  const patientFileActions = usePatientFileActions({
    session,
    readOnly: patientReadOnly,
    setFormError: setPacienteFormError,
    setPendingFiles: setPendingPatientFiles,
  });
  const {
    selectedPatientFiles,
    setSelectedPatientFiles,
    patientFilesModalLoading,
    setPatientFilesModalLoading,
    patientFilesModalError,
    setPatientFilesModalError,
    handlePacienteFilesChange,
    removePendingPatientFile,
    handleOpenPacienteFiles,
    closePatientFilesModal,
  } = patientFileActions;

  const patientObservacoesState = usePatientObservacoes({
    session,
    activeView,
    moduleMode,
    pacientes,
    editingPaciente,
    setPacientes,
    setEditingPacienteDetails,
    loadPacientes,
    loadDashboardSummary,
  });
  const patientProcedureActions = usePatientProcedureActions({
    readOnly: patientReadOnly,
    canEdit: canEditPatients,
    setFormData: setPacienteFormData,
    setFormError: setPacienteFormError,
    setModalOpen: setCbhpmModalOpen,
    setLookupError: setCbhpmError,
  });
  usePatientPaginationGuards({
    isAdmin,
    currentPage: pacienteCurrentPage,
    totalPages: pacienteTotalPages,
    cbhpmCurrentPage,
    cbhpmTotalPages: cbhpmTotalPageCount,
    setFilters: setPacienteFilters,
    setDebouncedFilters: setDebouncedPacienteFilters,
    setCurrentPage: setPacienteCurrentPage,
    setCbhpmCurrentPage,
  });
  const patientCrudActions = usePatientCrudActions({
    session,
    canCreatePatients,
    canEditPatients,
    canDeletePatients,
    patientList,
    patientForm,
    patientLookups,
    navigateToPatientForm: (recordId) => navigateToForm('patients', recordId),
    navigateToPatients: (replace) => navigateToView('patients', replace),
    onRecordLoadError: setRecordLoadError,
    loadPacientes,
    loadDashboardSummary,
    confirmAction,
    onPatientCreated: () => {
      if (draftScope) clearPatientDraft(draftScope);
      setPatientDraftActive(false);
      setPatientDraftRestored(false);
    },
  });

  const repeatSurgery = useRepeatSurgery({
    session,
    canCreatePatients,
    draftScope,
    confirmAction,
    hasUnsavedChanges: () => moduleMode === 'form' && canEditPatients && Boolean(patientForm.editingPacienteDetails
      && hasUnsavedPatientChanges(patientForm.editingPacienteDetails, pacienteFormData)),
    openNewForm: () => navigateToForm('patients', null),
    onError: (message) => (moduleMode === 'form' ? setPacienteFormError(message) : setPacientesError(message)),
  });

  const resetPatientsState = () => {
    resetPatientListState();
    resetPatientLookups();
    setSelectedPatientInfo(null);
    setSelectedPatientFiles(null);
    patientObservacoesState.resetPatientObservacoesState();
    setPatientFilesModalError('');
    setPatientFilesModalLoading(false);
    resetCbhpmLookup();
    setPatientDraftActive(false);
    setPatientDraftRestored(false);
    resetPacienteForm();
  };

  const openPatientsList = () => {
    if (!canAccessPatients) {
      return;
    }

    navigateToView('patients');
  };

  const openNewPacienteForm = () => {
    if (!canCreatePatients) {
      return;
    }
    navigateToForm('patients', null);
  };

  const applyNewPacienteDefaults = () => {
    if (isMedical && session) {
      setPacienteFormData((current) => ({
        ...current,
        medicoUserId: session.user.id,
        medico: session.user.nome,
      }));
    }
  };

  const discardPatientDraft = () => {
    if (draftScope) clearPatientDraft(draftScope);
    setPatientDraftRestored(false);
    repeatSurgery.clearRepeatNotice();
    resetPacienteForm();
    applyNewPacienteDefaults();
  };

  // Opened by the /pacientes/novo route (click, back/forward, reload or shared link).
  const initNewPacienteForm = () => {
    if (!canCreatePatients) {
      navigateToView('patients', true);
      return;
    }

    resetPacienteForm();
    applyNewPacienteDefaults();
    // "Repetir cirurgia" (#460) substitui o rascunho, já confirmado pela pessoa.
    const repeated = repeatSurgery.takePreparedSurgery();
    const draft = !repeated && draftScope ? loadPatientDraft(draftScope) : null;
    if (repeated ?? draft) setPacienteFormData((repeated ?? draft)!);
    setPatientDraftRestored(Boolean(draft));
    setPatientDraftActive(true);
    setPacienteSuccessMessage('');

    if (session) {
      void loadMedicalUsers(session.token);
    }

    if (session && !hospitais.length) {
      void loadHospitais(session.token);
    }

    if (session && !opmeFornecedores.length) {
      void loadOpmeFornecedores(session.token);
    }
  };

  const closePacienteForm = () => {
    if (draftScope && isNewPatientForm) clearPatientDraft(draftScope);
    setPatientDraftActive(false);
    setPatientDraftRestored(false);
    resetPacienteForm();
    navigateToView('patients');
  };

  useFormRouteSync({
    active: Boolean(session && !session.user.precisaTrocarSenha && canAccessPatients)
      && activeView === 'patients' && moduleMode === 'form',
    recordId: formRecordId,
    openNew: initNewPacienteForm,
    openRecord: patientCrudActions.loadPacienteForEdit,
    onLeave: () => setPacienteFormLoading(false),
  });

  // Salva a cada alteração enquanto o "Novo paciente" está aberto; sem conteúdo (ou após salvar), apaga.
  useEffect(() => {
    if (!patientDraftActive || !draftScope || !isNewPatientForm || editingPacienteId != null) return;
    savePatientDraft(draftScope, pacienteFormData);
  }, [patientDraftActive, draftScope, isNewPatientForm, editingPacienteId, pacienteFormData]);

  const clearPacienteFilters = () => {
    setPacienteFilters(emptyPacienteFilters);
  };

  // Banner de pendências: abre a lista já filtrada, sem esperar o debounce.
  const openPatientsWithConsolidationPending = () => {
    if (!canAccessPatients) return;
    const pendingFilters = { ...emptyPacienteFilters, pendenciaDataConsolidacao: true };
    setPacienteFilters(pendingFilters);
    setDebouncedPacienteFilters(pendingFilters);
    setPacienteCurrentPage(1);
    openPatientsList();
  };

  const refreshPacientes = () => {
    if (session) {
      void loadPacientes(session.token, true);
    }
  };

  // Importado não tem data de solicitação e cairia no fim da lista: mostra primeiro os últimos cadastrados.
  const showImportedPacientes = () => {
    setSortBy('cadastro');
    setSortDirection('desc');
    setPacienteCurrentPage(1);
    refreshPacientes();
  };

  const refreshCbhpm = () => {
    applyCbhpmFiltersNow();

    if (!session || !canSearchCbhpm || !canConsultCbhpm) {
      return;
    }

    void queryClient.invalidateQueries({ queryKey: queryKeys.cbhpmRoot(session.token) });
  };

  return {
    ...patientList,
    pacientesError: pacientesError || recordLoadError,
    ...patientForm,
    ...patientLookups,
    ...cbhpmLookup,
    ...patientExport,
    ...patientObservacoesState,
    // Preserve the public list aliases after spreading the CBHPM state,
    // which also owns fields named sortBy and sortDirection.
    sortBy,
    setSortBy,
    sortDirection,
    setSortDirection,
    cbhpmSortBy,
    setCbhpmSortBy,
    cbhpmSortDirection,
    setCbhpmSortDirection,
    selectedPatientInfo,
    setSelectedPatientInfo,
    selectedPatientFiles,
    patientFilesModalLoading,
    patientFilesModalError,
    cbhpmFilterHint,
    canConsultCbhpm,
    canSearchCbhpm,
    loadMedicalUsers,
    loadPacientes,
    loadHospitais,
    loadConvenios,
    loadOpmeFornecedores,
    loadCbhpm,
    resetPatientsState,
    resetPacienteForm,
    ...patientCrudActions,
    handlePacienteFilesChange,
    removePendingPatientFile,
    handleOpenPacienteFiles,
    ...patientProcedureActions,
    openPatientsList,
    openNewPacienteForm,
    closePacienteForm,
    patientDraftRestored,
    discardPatientDraft,
    handleRepetirCirurgia: repeatSurgery.handleRepetirCirurgia,
    repeatNotCopied: repeatSurgery.repeatNotCopied,
    clearPacienteFilters,
    openPatientsWithConsolidationPending,
    refreshPacientes,
    showImportedPacientes,
    refreshCbhpm,
    closePatientFilesModal,
  };
}

export type PatientsDomainState = ReturnType<typeof usePatientsDomain>;

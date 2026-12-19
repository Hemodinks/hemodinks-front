import type { IsCurrentRoute } from '../../shared/hooks/useFormRouteSync';
import { type FormEvent, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { createPaciente, createPacienteObservacao, deletePaciente, deletePacienteArquivo, getPaciente, reativarPaciente, updatePaciente, uploadPacienteArquivo } from '../../services';
import { queryClient } from '../../queryClient';
import { queryKeys } from '../../shared/queryKeys';
import type { ConfirmAction } from '../../shared/components/ConfirmationDialog';
import { getErrorMessage } from '../../shared/utils/formatters';
import type { AuthSession, Paciente, PacientePayload } from '../../types';
import { preparePatientPayload } from './patientDomainHelpers';
import type { usePatientForm } from './usePatientForm';
import type { usePatientList } from './usePatientList';
import type { usePatientLookups } from './usePatientLookups';

// Inativar/reativar paciente pedem o motivo, que vai para a trilha de auditoria.
const PATIENT_STATUS_REASON = { label: 'Motivo (obrigatório)', maxLength: 500,
  hint: 'Fica registrado na auditoria. Não inclua CPF nem informações clínicas.' };

type UsePatientCrudActionsOptions = {
  session: AuthSession | null;
  canCreatePatients: boolean;
  canEditPatients: boolean;
  canDeletePatients: boolean;
  patientList: ReturnType<typeof usePatientList>;
  patientForm: ReturnType<typeof usePatientForm>;
  patientLookups: ReturnType<typeof usePatientLookups>;
  navigateToPatientForm: (recordId: number) => void;
  navigateToPatients: (replace?: boolean) => void;
  onRecordLoadError: (message: string) => void;
  loadPacientes: (token?: string, forceRefresh?: boolean) => Promise<void>;
  loadDashboardSummary: (token?: string, forceRefresh?: boolean) => Promise<void>;
  confirmAction: ConfirmAction;
  // Chamado após cadastrar um paciente novo (apaga o rascunho do formulário).
  onPatientCreated?: () => void;
};

export function usePatientCrudActions(options: UsePatientCrudActionsOptions) {
  const { session, canCreatePatients, canEditPatients, canDeletePatients, patientList, patientForm, patientLookups,
    navigateToPatientForm, navigateToPatients, onRecordLoadError, loadPacientes, loadDashboardSummary, confirmAction, onPatientCreated } = options;
  const submitInFlightRef = useRef(false);
  const saveMutation = useMutation({
    mutationFn: ({ id, payload, token }: { id: number | null; payload: PacientePayload; token: string }) =>
      id ? updatePaciente(id, payload, token) : createPaciente(payload, token),
  });
  const deleteMutation = useMutation({ mutationFn: ({ id, token, motivo }: { id: number; token: string; motivo: string }) => deletePaciente(id, token, motivo) });
  const reactivateMutation = useMutation({ mutationFn: ({ id, token, motivo }: { id: number; token: string; motivo: string }) => reativarPaciente(id, token, motivo) });
  const deleteFileMutation = useMutation({
    mutationFn: ({ pacienteId, arquivoId, token }: { pacienteId: number; arquivoId: number; token: string }) =>
      deletePacienteArquivo(pacienteId, arquivoId, token),
  });
  const createObservationMutation = useMutation({
    mutationFn: ({ pacienteId, texto, token }: { pacienteId: number; texto: string; token: string }) =>
      createPacienteObservacao(pacienteId, { texto }, token),
  });

  const handleEditPaciente = (paciente: Paciente) => navigateToPatientForm(paciente.id);

  // Opened by the /pacientes/<id> route (click, back/forward, reload or shared link).
  const loadPacienteForEdit = async (pacienteId: number, isCurrent: IsCurrentRoute) => {
    if (!session) return;
    const listed = patientList.pacientes.find((paciente) => paciente.id === pacienteId);
    patientForm.resetPacienteForm();
    patientForm.setPacienteFormError('');
    onRecordLoadError('');
    patientList.setPacienteSuccessMessage('');
    patientForm.setPendingPatientFiles([]);
    patientForm.setPacienteFormLoading(true);
    try {
      const details = await getPaciente(pacienteId, session.token);
      if (!isCurrent()) return;
      patientForm.applyPacienteToForm(details);
    } catch (error) {
      if (!isCurrent()) return;
      if (listed) {
        patientForm.applyPacienteToForm(listed);
        patientForm.setPacienteFormError(getErrorMessage(error));
      } else {
        // Never leave an empty form on an edit URL: it would read as "novo paciente".
        onRecordLoadError(getErrorMessage(error));
        navigateToPatients(true);
      }
    } finally {
      if (isCurrent()) patientForm.setPacienteFormLoading(false);
    }
  };

  const handleSubmitPaciente = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || submitInFlightRef.current) return;
    if (patientForm.editingPacienteId && !canEditPatients) {
      patientForm.setPacienteFormError('Sem permissao para editar pacientes.'); return;
    }
    if (!patientForm.editingPacienteId && !canCreatePatients) {
      patientForm.setPacienteFormError('Sem permissao para cadastrar pacientes.'); return;
    }
    const prepared = preparePatientPayload({ pacienteFormData: patientForm.pacienteFormData, medicalUsers: patientLookups.medicalUsers,
      hospitais: patientLookups.hospitais, convenios: patientLookups.convenios, opmeFornecedores: patientLookups.opmeFornecedores });
    if (prepared.error || !prepared.payload) { patientForm.setPacienteFormError(prepared.error); return; }

    submitInFlightRef.current = true;
    patientForm.setPacienteFormLoading(true);
    patientForm.setPacienteFormError('');
    patientList.setPacienteSuccessMessage('');
    const observationText = patientForm.pacienteFormData.novaObservacao.trim();
    try {
      const savedPaciente = await saveMutation.mutateAsync({ id: patientForm.editingPacienteId, token: session.token,
        payload: { ...prepared.payload, arquivosPendentes: patientForm.pendingPatientFiles.length } });
      let warningMessage = '';
      for (const file of patientForm.pendingPatientFiles) await uploadPacienteArquivo(savedPaciente.id, file, session.token);
      if (observationText) {
        try { await createObservationMutation.mutateAsync({ pacienteId: savedPaciente.id, texto: observationText, token: session.token }); }
        catch (error) { warningMessage = getErrorMessage(error); }
      }
      const baseMessage = patientForm.editingPacienteId ? 'Paciente atualizado.' : 'Paciente cadastrado com sucesso.';
      patientList.setPacienteSuccessMessage(warningMessage ? `${baseMessage} Paciente salvo, mas a observação não foi enviada.`
        : observationText ? `${baseMessage} Observação enviada.` : baseMessage);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboardSummary(session.token), refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboardNotifications(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesRoot(session.token), refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacienteObservacoesRoot(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesPendenciasDataConsolidacao(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.hospitais(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.convenios(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.opmeFornecedores(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.motivosGlosa(session.token) }),
      ]);
      if (!patientForm.editingPacienteId) onPatientCreated?.();
      patientForm.resetPacienteForm();
      patientList.setPacienteCurrentPage(1);
      navigateToPatients();
      await loadPacientes(session.token, true);
      await loadDashboardSummary(session.token, true);
      if (warningMessage) patientList.setPacientesError(warningMessage);
    } catch (error) {
      patientForm.setPacienteFormError(getErrorMessage(error));
    } finally {
      submitInFlightRef.current = false;
      patientForm.setPacienteFormLoading(false);
    }
  };

  const deleteSelectedPaciente = async (paciente: Paciente, motivo = '') => {
    if (!session) return;
    if (!canDeletePatients) { patientList.setPacientesError('Apenas administradores podem inativar pacientes.'); return; }
    patientList.setPacientesError(''); patientList.setPacienteSuccessMessage('');
    try {
      await deleteMutation.mutateAsync({ id: paciente.id, token: session.token, motivo });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesPendenciasDataConsolidacao(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboardSummary(session.token), refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesRoot(session.token), refetchType: 'none' }),
      ]);
      patientList.setPacienteSuccessMessage('Paciente inativado.');
      await loadPacientes(session.token, true); await loadDashboardSummary(session.token, true);
    } catch (error) { patientList.setPacientesError(getErrorMessage(error)); }
  };
  const handleDeletePaciente = (paciente: Paciente) => confirmAction({ tone: 'delete', title: 'Inativar paciente?',
    message: `Deseja inativar "${paciente.nomePaciente}"? O paciente sairá das listas e o acesso dele ao portal será bloqueado. Os dados são mantidos e um administrador pode reativá-lo.`,
    confirmLabel: 'Sim', cancelLabel: 'Não', reason: PATIENT_STATUS_REASON,
    onConfirm: (motivo) => deleteSelectedPaciente(paciente, motivo) });

  const reactivateSelectedPaciente = async (paciente: Paciente, motivo = '') => {
    if (!session) return;
    if (!canDeletePatients) { patientList.setPacientesError('Apenas administradores podem reativar pacientes.'); return; }
    patientList.setPacientesError('');
    try {
      await reactivateMutation.mutateAsync({ id: paciente.id, token: session.token, motivo });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesPendenciasDataConsolidacao(session.token) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboardSummary(session.token), refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesRoot(session.token), refetchType: 'none' }),
      ]);
      patientList.setPacienteSuccessMessage('Paciente reativado.');
      await loadPacientes(session.token, true); await loadDashboardSummary(session.token, true);
    } catch (error) { patientList.setPacientesError(getErrorMessage(error)); }
  };
  const handleReativarPaciente = (paciente: Paciente) => confirmAction({ tone: 'update', title: 'Reativar paciente?',
    message: `Deseja reativar "${paciente.nomePaciente}"? O paciente volta para as listas.`,
    confirmLabel: 'Sim', cancelLabel: 'Não', reason: PATIENT_STATUS_REASON,
    onConfirm: (motivo) => reactivateSelectedPaciente(paciente, motivo) });

  const handleDeletePacienteArquivo = async (paciente: Paciente, arquivoId: number) => {
    if (!session) return;
    if (!canEditPatients) { patientList.setPacientesError('Sem permissao para excluir arquivo do paciente.'); return; }
    patientList.setPacientesError('');
    try {
      await deleteFileMutation.mutateAsync({ pacienteId: paciente.id, arquivoId, token: session.token });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboardSummary(session.token), refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: queryKeys.pacientesRoot(session.token), refetchType: 'none' }),
      ]);
      patientForm.setEditingPacienteDetails(await getPaciente(paciente.id, session.token));
      await loadPacientes(session.token, true); await loadDashboardSummary(session.token, true);
    } catch (error) { patientList.setPacientesError(getErrorMessage(error)); }
  };

  return { handleEditPaciente, loadPacienteForEdit, handleSubmitPaciente, handleDeletePaciente, handleReativarPaciente, handleDeletePacienteArquivo };
}

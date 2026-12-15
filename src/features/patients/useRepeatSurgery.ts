import { useRef, useState } from 'react';
import { getConvenios, getHospitais, getOpmeFornecedores, getPaciente, getScopedMedicalUsers } from '../../services';
import { queryClient } from '../../queryClient';
import type { ConfirmAction } from '../../shared/components/ConfirmationDialog';
import { queryKeys } from '../../shared/queryKeys';
import { getErrorMessage } from '../../shared/utils/formatters';
import type { AuthSession, Paciente } from '../../types';
import { loadPatientDraft } from './patientDraft';
import { buildRepeatSurgery, type RepeatSurgery } from './repeatSurgery';

type UseRepeatSurgeryOptions = {
  session: AuthSession | null;
  canCreatePatients: boolean;
  draftScope: string | null;
  confirmAction: ConfirmAction;
  /** Ficha aberta com alterações ainda não salvas. */
  hasUnsavedChanges: () => boolean;
  openNewForm: () => void;
  onError: (message: string) => void;
};

// "Repetir cirurgia" (#460): prepara um cadastro novo com a equipe, o hospital, o convênio, o OPME e os procedimentos.
// Nada é gravado: o formulário novo recebe os dados e a pessoa completa e salva.
export function useRepeatSurgery({ session, canCreatePatients, draftScope, confirmAction, hasUnsavedChanges, openNewForm, onError }: UseRepeatSurgeryOptions) {
  const preparedRef = useRef<RepeatSurgery | null>(null);
  const busyRef = useRef(false);
  const [repeatNotCopied, setRepeatNotCopied] = useState<string[] | null>(null);

  const prepare = async (pacienteId: number) => {
    if (!session || busyRef.current) return;
    busyRef.current = true;
    onError('');
    const { token } = session;
    try {
      // Listas sempre atualizadas: um médico ou convênio inativado há pouco não pode ser copiado.
      const [paciente, medicalUsers, hospitais, convenios, opmeFornecedores] = await Promise.all([
        getPaciente(pacienteId, token),
        queryClient.fetchQuery({ queryKey: queryKeys.medicalUsers(token), queryFn: () => getScopedMedicalUsers(token), staleTime: 0 }),
        queryClient.fetchQuery({ queryKey: queryKeys.hospitais(token), queryFn: () => getHospitais(token), staleTime: 0 }),
        queryClient.fetchQuery({ queryKey: queryKeys.convenios(token), queryFn: () => getConvenios(token), staleTime: 0 }),
        queryClient.fetchQuery({ queryKey: queryKeys.opmeFornecedores(token), queryFn: () => getOpmeFornecedores(token), staleTime: 0 }),
      ]);
      preparedRef.current = buildRepeatSurgery(paciente, { medicalUsers, hospitais, convenios, opmeFornecedores });
      openNewForm();
    } catch (error) {
      onError(getErrorMessage(error));
    } finally {
      busyRef.current = false;
    }
  };

  const handleRepetirCirurgia = (paciente: Paciente) => {
    if (!session || !canCreatePatients) return;
    const losses = [
      hasUnsavedChanges() && 'As alterações não salvas desta ficha serão perdidas.',
      draftScope && loadPatientDraft(draftScope) && 'Existe um cadastro novo em rascunho, que será substituído.',
    ].filter(Boolean);
    if (!losses.length) { void prepare(paciente.id); return; }
    confirmAction({ tone: 'update', title: 'Repetir cirurgia?', message: `${losses.join(' ')} Deseja continuar?`,
      confirmLabel: 'Continuar', cancelLabel: 'Cancelar', onConfirm: () => prepare(paciente.id) });
  };

  /** Chamado ao abrir "Novo paciente": entrega os dados preparados uma única vez. */
  const takePreparedSurgery = () => {
    const prepared = preparedRef.current;
    preparedRef.current = null;
    setRepeatNotCopied(prepared?.notCopied ?? null);
    return prepared?.data ?? null;
  };

  return { handleRepetirCirurgia, takePreparedSurgery, repeatNotCopied, clearRepeatNotice: () => setRepeatNotCopied(null) };
}

import type { Dispatch, SetStateAction } from 'react';
import type { CbhpmGeral, PacienteFormData } from '../../types';
import { normalizePacienteProcedimentos, withPrimaryProcedimento } from './patientUtils';

type Options = {
  readOnly: boolean;
  canEdit: boolean;
  setFormData: Dispatch<SetStateAction<PacienteFormData>>;
  setFormError: Dispatch<SetStateAction<string>>;
  setModalOpen: Dispatch<SetStateAction<boolean>>;
  setLookupError: Dispatch<SetStateAction<string>>;
};

export function usePatientProcedureActions({
  readOnly,
  canEdit,
  setFormData,
  setFormError,
  setModalOpen,
  setLookupError,
}: Options) {
  const handleOpenCbhpmModal = () => {
    if (readOnly || !canEdit) return;
    setModalOpen(true);
    setLookupError('');
  };

  // Quantidade > 1 inclui o mesmo procedimento várias vezes de uma vez (antes era preciso abrir o seletor de novo).
  const handleSelectCbhpm = (procedimento: CbhpmGeral, quantidade = 1) => {
    const vezes = Math.min(20, Math.max(1, Math.trunc(quantidade) || 1));
    const item = {
      cbhpmCodigo: procedimento.codigo,
      cbhpmPorte: procedimento.porte || '',
      procedimento: procedimento.procedimento,
      valorReferencia: procedimento.valorReferencia ?? null,
    };
    setFormData((current) => withPrimaryProcedimento({
      ...current,
      procedimentos: normalizePacienteProcedimentos([
        ...current.procedimentos,
        ...Array.from({ length: vezes }, () => ({ ...item })),
      ]),
    }));
    setFormError('');
    setModalOpen(false);
  };

  const handleRemovePacienteProcedimento = (indexToRemove: number) => {
    setFormData((current) => withPrimaryProcedimento({
      ...current,
      cbhpmCodigo: '',
      cbhpmPorte: '',
      procedimento: '',
      procedimentos: current.procedimentos.filter((_, index) => index !== indexToRemove),
    }));
  };

  return {
    handleOpenCbhpmModal,
    handleSelectCbhpm,
    handleRemovePacienteProcedimento,
  };
}

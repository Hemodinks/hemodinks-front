import type { PacienteFilters } from '../../appTypes';
import type { Convenio, MedicalUserOption } from '../../types';
import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { getSurgeryStatusLabel } from '../../shared/surgeryStatus';
import { formatPersonName, toDisplayDate } from '../../shared/utils/formatters';
import { emptyPacienteFilters } from './patientUtils';

export type ActivePatientFilter = {
  key: string;
  label: string;
  remove: (current: PacienteFilters) => PacienteFilters;
};

const SITUACAO_LABELS = { ativos: 'Ativos', inativos: 'Inativos', todos: 'Todos' } as const;

// Etiquetas dos filtros aplicados na listagem. "Situação: Ativos" é o padrão e não vira etiqueta; a pendência de
// consolidação tem aviso próprio (PatientFilters) e também fica de fora.
export function getActivePatientFilters(
  filters: PacienteFilters,
  { medicalUsers, convenios, isAdmin }: { medicalUsers: MedicalUserOption[]; convenios: Convenio[]; isAdmin: boolean },
): ActivePatientFilter[] {
  const active: ActivePatientFilter[] = [];
  if (filters.tipoCirurgia) {
    active.push({ key: 'tipo', label: `Tipo: ${getSurgeryTypeLabel(filters.tipoCirurgia)}`, remove: (current) => ({ ...current, tipoCirurgia: '' }) });
  }
  if (filters.statusCirurgia) {
    active.push({ key: 'status', label: `Status: ${getSurgeryStatusLabel(filters.statusCirurgia)}`, remove: (current) => ({ ...current, statusCirurgia: '' }) });
  }
  for (const id of filters.medicoUserIds) {
    const name = medicalUsers.find((user) => user.id === id)?.nome;
    active.push({ key: `medico-${id}`, label: `Cirurgião: ${name ? formatPersonName(name) : `#${id}`}`,
      remove: (current) => ({ ...current, medicoUserIds: current.medicoUserIds.filter((value) => value !== id) }) });
  }
  for (const id of filters.convenioIds) {
    const name = convenios.find((item) => item.idConvenio === id)?.descricaoConvenio;
    active.push({ key: `convenio-${id}`, label: `Convênio: ${name ?? `#${id}`}`,
      remove: (current) => ({ ...current, convenioIds: current.convenioIds.filter((value) => value !== id) }) });
  }
  if (filters.procedimento.trim()) {
    active.push({ key: 'procedimento', label: `Procedimento: ${filters.procedimento.trim()}`, remove: (current) => ({ ...current, procedimento: '' }) });
  }
  const dates: [keyof PacienteFilters, string][] = [
    ['dataInicio', 'Consolidadas a partir de'], ['dataFinal', 'Consolidadas até'],
    ['dataSolicitacaoInicio', 'Solicitação a partir de'], ['dataSolicitacaoFinal', 'Solicitação até'],
  ];
  for (const [field, prefix] of dates) {
    const value = filters[field];
    if (typeof value === 'string' && value) {
      active.push({ key: field, label: `${prefix} ${toDisplayDate(value) || value}`, remove: (current) => ({ ...current, [field]: '' }) });
    }
  }
  const situacao = filters.situacao ?? emptyPacienteFilters.situacao;
  if (isAdmin && situacao && situacao !== emptyPacienteFilters.situacao) {
    active.push({ key: 'situacao', label: `Situação: ${SITUACAO_LABELS[situacao]}`, remove: (current) => ({ ...current, situacao: emptyPacienteFilters.situacao }) });
  }
  return active;
}

import type { ExtratoMedico, ExtratoMedicoCirurgia } from '../../services';
import type { MedicalUserOption, Paciente } from '../../types';
import { formatPersonName } from '../../shared/utils/formatters';

export const STATEMENT_MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export const STATEMENT_NOTE = 'O mês é o da cirurgia, não o do pagamento. Nas cirurgias já pagas, o valor pago pode ser diferente do faturado; por isso a soma de pago, glosado e a receber nem sempre é igual ao faturado.';

export type StatementPeriod = { year: number; month: number };

export const getPeriodLabel = ({ year, month }: StatementPeriod) => `${STATEMENT_MONTHS[month - 1]} de ${year}`;

export const getStatementStatus = (item: ExtratoMedicoCirurgia) =>
  !item.statusPago ? 'A receber' : item.pago == null ? 'Paga, sem valor registrado' : 'Paga';

export function isExtratoMedico(value: unknown): value is ExtratoMedico {
  const data = value as ExtratoMedico | undefined;
  return Boolean(data) && typeof data === 'object' && Array.isArray(data.cirurgias) && Array.isArray(data.participacoesAuxiliar)
    && typeof data.resumo?.faturado === 'number';
}

/** Médicos com cirurgia registrada (inclusive inativos) mais os ativos. A Equipe só consulta os próprios membros. */
export function getStatementDoctors(patients: Paciente[], medicalUsers: MedicalUserOption[], onlyMedicalUsers: boolean) {
  const doctors = new Map(medicalUsers.map((item) => [item.id, formatPersonName(item.nome)]));
  if (!onlyMedicalUsers) for (const patient of patients) {
    for (const [id, name] of [
      [patient.medicoUserId, patient.medico],
      [patient.medicoAuxiliar1UserId, patient.medicoAuxiliar1],
      [patient.medicoAuxiliar2UserId, patient.medicoAuxiliar2],
    ] as const) if (id != null && name?.trim() && !doctors.has(id)) doctors.set(id, formatPersonName(name));
  }
  return [...doctors].map(([id, name]) => ({ id, name })).sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'));
}

/** Anos para escolher e mês inicial: o mais recente com cirurgia, sem passar do mês atual. */
export function getStatementPeriods(patients: Paciente[], today = new Date()) {
  const current = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const months = patients.map((item) => item.dataAtendimento?.slice(0, 7) ?? '').filter((value) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(value));
  const latest = months.filter((value) => value <= current).sort().at(-1) ?? current;
  const years = [...new Set([today.getFullYear(), ...months.map((value) => Number(value.slice(0, 4)))])].sort((left, right) => right - left);
  return { years, initial: { year: Number(latest.slice(0, 4)), month: Number(latest.slice(5)) } };
}

export function getStatementFileName(data: ExtratoMedico) {
  const doctor = data.medico.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `extrato-${doctor || 'medico'}-${data.ano}-${String(data.mes).padStart(2, '0')}.pdf`;
}

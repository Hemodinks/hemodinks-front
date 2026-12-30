import { get } from './api';

// #543: extrato mensal do médico. Os valores vêm calculados da API; o mês é o da cirurgia consolidada.
export type ExtratoMedicoCirurgia = {
  pacienteId: number;
  paciente: string;
  data: string;
  convenio: string;
  procedimento: string;
  faturado: number;
  /** Nulo: ainda não paga ou marcada como paga sem valor (ver statusPago). */
  pago: number | null;
  glosado: number;
  aReceber: number;
  statusPago: boolean;
};

export type ExtratoMedico = {
  medicoUserId: number;
  medico: string;
  ano: number;
  mes: number;
  resumo: { cirurgias: number; faturado: number; pago: number; glosado: number; aReceber: number; pagasSemValor: number };
  cirurgias: ExtratoMedicoCirurgia[];
  /** Cirurgias em que o médico foi auxiliar: sem valores e fora dos totais. */
  participacoesAuxiliar: Array<{ pacienteId: number; paciente: string; data: string; convenio: string; procedimento: string; cirurgiao: string | null }>;
};

/** Sem `medicoUserId` a API devolve o extrato do próprio médico; os demais perfis precisam informar. */
export function getExtratoMedico(token: string, query: { ano: number; mes: number; medicoUserId?: number }) {
  return get<ExtratoMedico>('/api/faturamentos-medicos/extrato-medico', token, {
    params: Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined)),
  });
}

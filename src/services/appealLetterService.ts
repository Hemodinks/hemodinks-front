import { get, post, put } from './api';
import type { MotivoGlosa } from './billingService';

// #542: carta de recurso de glosa. O PDF é montado no navegador; a API só entrega os dados e registra a geração.
export type CartaRecursoGlosa = {
  clinica: string;
  clinicaCnpj: string | null;
  paciente: string;
  convenio: string | null;
  medico: string | null;
  hospital: string | null;
  dataAtendimento: string | null;
  guiaAutorizacao: string | null;
  guiaInternacaoOuSadt: string | null;
  procedimentos: { codigo: string | null; descricao: string }[];
  valorGlosa: number | null;
  pagamentoRegistrado: boolean;
  motivoGlosa: string | null;
  justificativa: string;
  dataGlosa: string | null;
  prazoRecursoGlosa: string | null;
  dataEnvioRecursoGlosa: string | null;
};

export function getCartaRecursoGlosa(token: string, pacienteId: number) {
  return get<CartaRecursoGlosa>(`/api/pacientes/${pacienteId}/carta-recurso-glosa`, token);
}

/** Só registra na trilha que a carta foi gerada (sem o conteúdo). */
export function registrarCartaRecursoGlosa(token: string, pacienteId: number) {
  return post<void>(`/api/pacientes/${pacienteId}/carta-recurso-glosa`, undefined, token);
}

/** `dataEnvioAtual` é a data que a tela mostrava; se outra pessoa mudou, a API responde 409. */
export function marcarEnvioRecursoGlosa(token: string, pacienteId: number, dataEnvio: string, dataEnvioAtual: string | null) {
  return put<{ dataEnvioRecursoGlosa: string }>(`/api/pacientes/${pacienteId}/recurso-glosa/envio`, { dataEnvio, dataEnvioAtual }, token);
}

/** Texto vazio volta ao padrão do sistema. */
export function updateJustificativaRecurso(token: string, motivoId: number, justificativaRecurso: string) {
  return put<MotivoGlosa>(`/api/motivos-glosa/${motivoId}/justificativa-recurso`, { justificativaRecurso }, token);
}

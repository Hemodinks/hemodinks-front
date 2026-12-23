import type {
  AuditoriaClinicaItem,
  Paciente,
  PacienteArquivo,
  PacienteListQuery,
  PacienteObservacao,
  PacientePayload,
  PagedResult,
} from '../types';
import { del, get, getBlob, post, put, upload } from './api';
import type { MotivoDeclinio } from '../shared/surgeryStatus';
import { buildListQueryParams } from './queryParams';
import { withUsageSignal } from './usageSignal';

export function getPacientes(token: string, query?: PacienteListQuery) {
  return get<PagedResult<Paciente>>('/api/pacientes/', token, {
    params: buildListQueryParams(query),
  });
}

export type SolicitacoesCirurgiaDia = { data: string; total: number };

// Quantas cirurgias foram solicitadas em cada dia (datas yyyy-MM-dd, até 62 dias); mesmo escopo da listagem.
export function getSolicitacoesCirurgiaCalendario(token: string, inicio: string, fim: string) {
  return get<SolicitacoesCirurgiaDia[]>('/api/pacientes/calendario/solicitacoes', token, {
    params: new URLSearchParams({ inicio, fim }),
  });
}

export type DataConsolidacaoPendencias = { total: number; anoMinimo: number; anoMaximo: number };

export function getDataConsolidacaoPendencias(token: string) {
  return get<DataConsolidacaoPendencias>('/api/pacientes/pendencias/data-consolidacao', token);
}

export function getPaciente(id: number, token: string) {
  return get<Paciente>(`/api/pacientes/${id}`, token);
}

// #544: importação por planilha. A resposta nunca traz CPF; o arquivo é reenviado na confirmação.
export type ImportacaoPacientesSituacao =
  'valido' | 'importado' | 'ja-cadastrado' | 'possivel-duplicado' | 'repetido-no-arquivo' | 'invalido';

export type ImportacaoPacientes = {
  confirmada: boolean;
  importados: number;
  resumo: { linhas: number; validas: number; duplicadas: number; invalidas: number };
  itens: { linha: number; nome: string; situacao: ImportacaoPacientesSituacao; mensagem: string | null }[];
};

function importacaoBody(file: File) {
  const body = new FormData();
  body.append('arquivo', file);
  return body;
}

export function previewImportacaoPacientes(token: string, file: File) {
  return upload<ImportacaoPacientes>('/api/pacientes/importacao/previa', importacaoBody(file), token);
}

export function confirmImportacaoPacientes(token: string, file: File) {
  return upload<ImportacaoPacientes>('/api/pacientes/importacao/confirmar', importacaoBody(file), token);
}

export function createPaciente(payload: PacientePayload, token: string) {
  return withUsageSignal(post<Paciente>('/api/pacientes/', payload, token), 'acao:salvar-paciente');
}

export function updatePaciente(id: number, payload: PacientePayload, token: string) {
  return withUsageSignal(put<Paciente>(`/api/pacientes/${id}`, payload, token), 'acao:salvar-paciente');
}

// A API inativa o paciente (prontuario e arquivos preservados); so Administrador. Motivo obrigatorio (ate 500).
export function deletePaciente(id: number, token: string, motivo: string) {
  return del<void>(`/api/pacientes/${id}`, token, {}, { motivo });
}

// Trilha do paciente (inclui atendimentos dele); so Administrador/SuperAdministrador, sempre na clinica ativa.
export function getPacienteAuditoria(id: number, token: string, page: number, pageSize: number) {
  const params = new URLSearchParams({ pacienteId: String(id), page: String(page), pageSize: String(pageSize) });
  return get<PagedResult<AuditoriaClinicaItem>>('/api/auditoria-clinica', token, { params });
}

export function reativarPaciente(id: number, token: string, motivo: string) {
  return post<void>(`/api/pacientes/${id}/reativacao`, { motivo }, token);
}

// "Paciente desistiu": status Declinada (só antes da consolidação). Mesmo acesso de editar o paciente.
// Com "Outro", a descrição é obrigatória (até 500 caracteres); nos demais motivos não é enviada.
export function declinarCirurgia(id: number, token: string, motivo: MotivoDeclinio, descricao?: string) {
  return post<void>(`/api/pacientes/${id}/declinio`, motivo === 'Outro' ? { motivo, descricao } : { motivo }, token);
}

export function desfazerDeclinioCirurgia(id: number, token: string) {
  return del<void>(`/api/pacientes/${id}/declinio`, token);
}

export function uploadPacienteArquivo(id: number, file: File, token: string) {
  const body = new FormData();
  body.append('file', file);
  return upload<PacienteArquivo>(`/api/pacientes/${id}/arquivos`, body, token);
}

export function getPacienteObservacoes(id: number, token: string) {
  return get<PacienteObservacao[]>(`/api/pacientes/${id}/observacoes`, token);
}

export function createPacienteObservacao(
  id: number,
  payload: { texto: string; observacaoPaiId?: number | null },
  token: string,
) {
  return post<{ pacienteId: number; createdCount: number }>(`/api/pacientes/${id}/observacoes`, payload, token);
}

export function markPacienteObservacoesAsRead(id: number, token: string) {
  return post<{ pacienteId: number; updatedCount: number }>(
    `/api/pacientes/${id}/observacoes/marcar-lidas`,
    undefined,
    token,
  );
}

export function deletePacienteArquivo(id: number, arquivoId: number, token: string) {
  return del<void>(`/api/pacientes/${id}/arquivos/${arquivoId}`, token);
}

export function downloadPacienteArquivo(id: number, arquivoId: number, token: string) {
  return getBlob(`/api/pacientes/${id}/arquivos/${arquivoId}/download`, token);
}

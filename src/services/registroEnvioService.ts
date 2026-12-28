import type { PagedResult } from '../types';
import { get, post } from './api';

// Log de envios (Opções → Envios de e-mail e notificações): só Administrador e SuperAdministrador, sempre da clínica
// ativa. A API guarda só metadados (canal, tipo, remetente, destinatário, situação e datas), nunca conteúdo ou código.
export type RegistroEnvioCanal = 'email' | 'notificacao' | 'push' | 'whatsapp';
export type RegistroEnvioTipo = 'primeiro-acesso' | 'recuperacao-senha' | 'troca-email' | 'suporte' | 'evento-agenda'
  | 'aviso-agenda' | 'link-whatsapp';
export type RegistroEnvioStatus = 'enviado' | 'enfileirado' | 'falha' | 'cancelado';
export type RegistroEnvioOrdem = 'data' | '-data' | 'tipo' | '-tipo' | 'destinatario' | '-destinatario' | 'situacao' | '-situacao';

export type RegistroEnvioItem = {
  id: number;
  canal: RegistroEnvioCanal;
  tipo: RegistroEnvioTipo;
  status: RegistroEnvioStatus;
  remetenteUsuarioId: number | null;
  remetenteNome: string | null;
  destinatarioUsuarioId: number | null;
  destinatarioNome: string | null;
  destinatarioEmail: string | null;
  criadoEmUtc: string;
  enviadoEmUtc: string | null;
  // Código curto (ex.: provedor-indisponivel) só em falha ou cancelamento; nunca a mensagem de erro do provedor.
  motivoFalha?: string | null;
};

export type RegistrosEnvioQuery = {
  page?: number;
  pageSize?: number;
  canal?: string;
  tipo?: string;
  status?: string;
  busca?: string;
  periodoInicio?: string;
  periodoFim?: string;
  ordem?: RegistroEnvioOrdem;
};

export type ResumoRegistrosEnvio = {
  dias: number;
  enviados: number;
  enfileirados: number;
  falhas: number;
  cancelados: number;
  falhasUltimas24h: number;
};

export type ReenvioRegistroEnvio = { status: 'enviado' | 'falha'; message: string };

export function getRegistrosEnvio(token: string, query: RegistrosEnvioQuery = {}) {
  const params = new URLSearchParams({ page: String(query.page ?? 1), pageSize: String(query.pageSize ?? 20) });
  for (const key of ['canal', 'tipo', 'status', 'busca', 'periodoInicio', 'periodoFim'] as const) {
    const value = query[key]?.trim();
    if (value) params.set(key, value);
  }
  // A data mais recente primeiro é o padrão da API: só envia quando o usuário escolheu outra ordem.
  if (query.ordem && query.ordem !== '-data') params.set('ordem', query.ordem);
  return get<PagedResult<RegistroEnvioItem>>('/api/registros-envio', token, { params });
}

export function getResumoRegistrosEnvio(token: string, dias = 7) {
  return get<ResumoRegistrosEnvio>('/api/registros-envio/resumo', token, { params: { dias } });
}

// Só o convite de primeiro acesso que falhou; a API confere tudo de novo (clínica, perfil e situação do usuário).
export function reenviarRegistroEnvio(token: string, id: number) {
  return post<ReenvioRegistroEnvio>(`/api/registros-envio/${id}/reenviar`, undefined, token);
}

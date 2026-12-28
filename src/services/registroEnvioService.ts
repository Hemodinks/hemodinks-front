import type { PagedResult } from '../types';
import { get } from './api';

// Log de envios (Opções → Envios de e-mail e notificações): só Administrador e SuperAdministrador, sempre da clínica
// ativa. A API guarda só metadados (canal, tipo, remetente, destinatário, situação e datas), nunca conteúdo ou código.
export type RegistroEnvioCanal = 'email' | 'notificacao' | 'push';
export type RegistroEnvioTipo = 'primeiro-acesso' | 'recuperacao-senha' | 'troca-email' | 'suporte' | 'evento-agenda' | 'aviso-agenda';
export type RegistroEnvioStatus = 'enviado' | 'enfileirado' | 'falha';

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
};

export function getRegistrosEnvio(token: string, query: RegistrosEnvioQuery = {}) {
  const params = new URLSearchParams({ page: String(query.page ?? 1), pageSize: String(query.pageSize ?? 20) });
  for (const key of ['canal', 'tipo', 'status', 'busca', 'periodoInicio', 'periodoFim'] as const) {
    const value = query[key]?.trim();
    if (value) params.set(key, value);
  }
  return get<PagedResult<RegistroEnvioItem>>('/api/registros-envio', token, { params });
}

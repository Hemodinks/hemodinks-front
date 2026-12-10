import type { AuditoriaClinicaItem, PagedResult } from '../types';
import { get, post } from './api';

// Auditoria das configurações do usuário: o próprio usuário registra a mudança de preferência (lista fechada de chaves
// e valores na API); só Administrador e SuperAdministrador listam, na clínica ativa.
export type ConfiguracaoChave = 'tema' | 'cores' | 'calculadora' | 'clima' | 'clima-cidade' | 'noticias'
  | 'horario' | 'fuso-horario' | 'horario-verao';
export type ConfiguracaoAlteracao = { chave: ConfiguracaoChave; de?: string | null; para: string };
export type AuditoriaConfiguracoesQuery = { page?: number; pageSize?: number; acao?: string };

export function registrarAlteracaoConfiguracao(token: string, alteracao: ConfiguracaoAlteracao) {
  return post<void>('/api/configuracoes-usuario/alteracoes', alteracao, token);
}

export function getAuditoriaConfiguracoes(token: string, query: AuditoriaConfiguracoesQuery = {}) {
  const params = new URLSearchParams({ page: String(query.page ?? 1), pageSize: String(query.pageSize ?? 20) });
  if (query.acao) params.set('acao', query.acao);
  return get<PagedResult<AuditoriaClinicaItem>>('/api/auditoria-configuracoes', token, { params });
}

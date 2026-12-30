import { get, post } from './api';

// Chaves do catálogo fixo da API (UsoSistemaCatalogo). Chave fora da lista é recusada pelo servidor.
export const USAGE_KEYS = [
  'tela:painel-inicial', 'tela:usuarios', 'tela:usuarios-formulario', 'tela:meu-cadastro', 'tela:pacientes',
  'tela:pacientes-formulario', 'tela:auditoria-pacientes', 'tela:faturamento-medico', 'tela:historico-faturamento',
  'tela:relatorios', 'tela:tutoriais', 'tela:grupos-medicos', 'tela:grupos-medicos-formulario', 'tela:agenda',
  'tela:clinicas', 'tela:opcoes-configuracoes', 'tela:opcoes-convenios', 'tela:opcoes-auditoria',
  'tela:opcoes-monitoramento', 'tela:opcoes-seguranca', 'tela:opcoes-envios', 'tela:opcoes-sessoes', 'tela:opcoes-uso-sistema',
  'acao:exportar-lista-pacientes', 'acao:exportar-ficha-paciente', 'acao:importar-pacientes', 'acao:exportar-relatorio',
  'acao:exportar-faturamento-individual', 'acao:extrato-medico', 'acao:carta-recurso-glosa',
  'acao:exportar-evento-calendario', 'acao:calculadora', 'acao:como-usar', 'acao:tutorial-iniciado',
  'acao:mensagem-suporte', 'acao:paleta-comandos', 'acao:salvar-paciente', 'acao:salvar-usuario',
  'acao:salvar-grupo-medico', 'acao:salvar-evento-agenda', 'acao:exportar-uso-sistema',
] as const;

export type UsageKey = typeof USAGE_KEYS[number];

export type UsageEvent = { chave: UsageKey; quantidade: number };

export type PlatformUsageDay = { dia: string; total: number };

export type PlatformUsageItem = {
  chave: string;
  tipo: 'tela' | 'acao';
  nome: string;
  total: number;
  // Mesmo número de dias, logo antes do início (cortado na retenção).
  totalAnterior: number;
  ultimoUso: string | null;
  diasSemUso: number | null;
  porDia: PlatformUsageDay[];
  porClinica: Array<{ clinicaId: number; total: number }>;
};

export type PlatformUsageSummary = {
  inicio: string;
  fim: string;
  // Nulos quando o período anterior cairia todo fora da retenção.
  inicioAnterior: string | null;
  fimAnterior: string | null;
  clinicaId: number | null;
  hoje: string;
  retencaoMeses: number;
  // Dia mais antigo guardado (nulo se nada foi contado ainda).
  primeiroRegistro: string | null;
  total: number;
  totalAnterior: number;
  itens: PlatformUsageItem[];
  porDia: PlatformUsageDay[];
  clinicas: Array<{ id: number; nome: string }>;
};

// Só contagem: a API grava o agregado da clínica ativa por dia, sem usuário.
export function sendUsageEvents(eventos: UsageEvent[], token: string) {
  return post<void>('/api/uso-sistema/eventos', { eventos }, token);
}

// Somente SuperAdmin (o servidor recusa os demais perfis).
export function getPlatformUsage(params: { inicio?: string; fim?: string; clinicaId?: number | null }, token: string) {
  const query = new URLSearchParams();
  if (params.inicio) query.set('inicio', params.inicio);
  if (params.fim) query.set('fim', params.fim);
  if (params.clinicaId) query.set('clinicaId', String(params.clinicaId));
  const suffix = query.toString();
  return get<PlatformUsageSummary>(`/api/platform/uso-sistema${suffix ? `?${suffix}` : ''}`, token);
}

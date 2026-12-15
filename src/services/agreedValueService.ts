import { del, get, post, put } from './api';

// #541: pago x combinado. O combinado é calculado pela API com os preços negociados por convênio e o modelo da clínica.
export type ModeloCalculo = 'percentual-por-convenio' | 'soma-integral';
export type SituacaoCombinado = 'abaixo' | 'glosa' | 'conforme' | 'acima' | 'sem-preco' | 'sem-valor-pago' | 'em-aberto';

export type PagoXCombinadoResumo = {
  comparadas: number;
  abaixoDoCombinado: number;
  semPreco: number;
  semValorPago: number;
  emAberto: number;
  combinado: number;
  pago: number;
  explicadoPorGlosa: number;
  semExplicacao: number;
  pagoAMais: number;
};

export type PagoXCombinadoItem = {
  pacienteId: number;
  paciente: string;
  dataAtendimento: string;
  convenioId: number | null;
  convenio: string;
  situacao: SituacaoCombinado;
  combinado: number | null;
  pago: number | null;
  glosa: number;
  /** Positiva: falta receber em relação ao combinado. Negativa: pago a mais. */
  diferenca: number | null;
  explicadaPorGlosa: number;
  semExplicacao: number;
  procedimentos: Array<{ codigo: string | null; procedimento: string; preco: number | null; percentual: number | null; valor: number | null }>;
};

export type PagoXCombinado = {
  modelo: ModeloCalculo;
  modeloPadrao: ModeloCalculo;
  percentualPadrao: number;
  total: PagoXCombinadoResumo;
  convenios: Array<{ convenioId: number | null; convenio: string; percentualDemais: number | null; resumo: PagoXCombinadoResumo }>;
  itens: PagoXCombinadoItem[];
};

export type PagoXCombinadoQuery = { modelo?: ModeloCalculo | ''; inicio?: string; fim?: string; convenioId?: number };

const BASE = '/api/faturamentos-medicos/pago-x-combinado';

export function getPagoXCombinado(token: string, query: PagoXCombinadoQuery = {}) {
  return get<PagoXCombinado>(BASE, token, {
    params: Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== '')),
  });
}

export type ConvenioPercentual = { convenioId: number; convenio: string; percentualDemais: number | null };
export type ValorCombinadoConfiguracao = { modelo: ModeloCalculo; percentualPadrao: number; convenios: ConvenioPercentual[] };

export function getValorCombinadoConfiguracao(token: string) {
  return get<ValorCombinadoConfiguracao>(`${BASE}/configuracao`, token);
}

export function updateModeloValorCombinado(token: string, modelo: ModeloCalculo) {
  return put<ValorCombinadoConfiguracao>(`${BASE}/configuracao`, { modelo }, token);
}

// Nulo volta ao percentual padrão.
export function updateConvenioPercentual(token: string, convenioId: number, percentualDemais: number | null) {
  return put<ConvenioPercentual>(`${BASE}/convenios/${convenioId}/percentual`, { percentualDemais }, token);
}

export type ConvenioPreco = {
  id: number;
  convenioId: number;
  cbhpmCodigo: string;
  valorNegociado: number;
  percentualPrincipal: number;
  percentualAuxiliar1: number;
  percentualAuxiliar2: number;
  vigenciaInicio: string;
  vigenciaFinal: string | null;
  ativo: boolean;
};

const PRICES = '/api/convenios-procedimentos-precos';

export function getConvenioPrecos(token: string, convenioId: number) {
  return get<ConvenioPreco[]>(`${PRICES}/`, token, { params: { convenioId } });
}

export function saveConvenioPreco(token: string, { id, ...preco }: Omit<ConvenioPreco, 'id'> & { id?: number }) {
  return id ? put<ConvenioPreco>(`${PRICES}/${id}`, preco, token) : post<ConvenioPreco>(`${PRICES}/`, preco, token);
}

export function deleteConvenioPreco(token: string, id: number) {
  return del<void>(`${PRICES}/${id}`, token);
}

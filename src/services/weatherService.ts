import { get } from './api';

// Clima do Painel inicial: a API intermedeia o INMET (previsão oficial) e o IBGE (municípios), com cache.
export type MunicipioClima = { codigo: number; nome: string };
export type PrevisaoPeriodo = {
  periodo: 'manha' | 'tarde' | 'noite'; resumo: string; tempMin: number | null; tempMax: number | null;
  umidadeMin: number | null; umidadeMax: number | null; ventoDirecao: string | null; ventoIntensidade: string | null;
};
export type PrevisaoDia = {
  data: string; diaSemana: string | null; resumo: string; tempMin: number | null; tempMax: number | null;
  umidadeMin: number | null; umidadeMax: number | null; periodos: PrevisaoPeriodo[];
};
export type PrevisaoClima = { codigo: number; municipio: string; uf: string; fonte: string; dias: PrevisaoDia[] };

// Aviso meteorológico oficial do INMET. nivel: 1 Perigo Potencial, 2 Perigo, 3 Grande Perigo; datas ISO com fuso.
export type AlertaClima = {
  id: string; descricao: string; severidade: string; nivel: 1 | 2 | 3; cor: string;
  inicio: string; fim: string; riscos: string[]; instrucoes: string[];
};

// Temperatura medida perto do município: estação automática do INMET ou aeroporto mais próximo (METAR da NOAA).
// fonte: 'inmet' | 'aeroporto'; medidoEm ISO com fuso; 404 quando não há medição recente.
export type CondicaoAtualClima = {
  codigo: number; fonte: 'inmet' | 'aeroporto'; estacao: string; local: string; distanciaKm: number;
  medidoEm: string; temperatura: number; umidade: number | null;
};

export function getClimaCondicaoAtual(token: string, codigo: number) {
  return get<CondicaoAtualClima>(`/api/clima/condicao-atual/${codigo}`, token);
}

export function getClimaAlertas(token: string, codigo: number) {
  return get<AlertaClima[]>(`/api/clima/alertas/${codigo}`, token);
}

export function getClimaMunicipios(token: string, uf: string) {
  return get<MunicipioClima[]>('/api/clima/municipios', token, { params: new URLSearchParams({ uf }) });
}

export function getClimaPrevisao(token: string, codigo: number) {
  return get<PrevisaoClima>(`/api/clima/previsao/${codigo}`, token);
}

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

export function getClimaMunicipios(token: string, uf: string) {
  return get<MunicipioClima[]>('/api/clima/municipios', token, { params: new URLSearchParams({ uf }) });
}

export function getClimaPrevisao(token: string, codigo: number) {
  return get<PrevisaoClima>(`/api/clima/previsao/${codigo}`, token);
}

import type { ModeloCalculo, PagoXCombinado, PagoXCombinadoItem, PagoXCombinadoResumo, SituacaoCombinado } from '../../services';
import type { IndicatorTone } from '../../shared/components/indicatorTone/indicatorTone';
import { ADMIN_PROFILE_ID, CONTROLLER_PROFILE_ID, MEDICAL_PROFILE_ID, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatterConstants';
import { formatCurrency } from '../../shared/utils/formatters';

// #541: nomes, textos e somas do "pago x combinado", iguais em Faturamento, Histórico, Relatórios e exportações.
export type AgreedValueFilters = { modeloCalculo?: ModeloCalculo | ''; situacaoCombinado?: SituacaoCombinado | '' };
export type AgreedValueMap = ReadonlyMap<number, PagoXCombinadoItem>;

export const CALCULATION_MODELS: Array<{ value: ModeloCalculo; label: string; short: string; description: string }> = [
  {
    value: 'percentual-por-convenio', label: 'Percentual por convênio', short: 'percentual por convênio',
    description: 'O procedimento de maior preço entra a 100%. Os demais entram com o percentual definido para o convênio.',
  },
  {
    value: 'soma-integral', label: 'Somar tudo a 100%', short: 'soma integral (100%)',
    description: 'Todos os procedimentos entram com o preço cheio. O percentual do convênio não é usado.',
  },
];

export const getCalculationModel = (value: ModeloCalculo) => CALCULATION_MODELS.find((model) => model.value === value) ?? CALCULATION_MODELS[0];

export const AGREED_SITUATIONS: Array<{ value: SituacaoCombinado; label: string; /** Dentro da coluna "Pago x combinado". */ shortLabel: string; tone: IndicatorTone; help: string }> = [
  { value: 'abaixo', label: 'Abaixo do combinado', shortLabel: 'Abaixo', tone: 'bad', help: 'Recebeu menos e a glosa não explica toda a diferença.' },
  { value: 'glosa', label: 'Diferença por glosa', shortLabel: 'Glosa explica', tone: 'warning', help: 'Recebeu menos, e a glosa registrada explica a diferença.' },
  { value: 'conforme', label: 'Conforme o combinado', shortLabel: 'Conforme', tone: 'good', help: 'O valor pago é igual ao combinado.' },
  { value: 'acima', label: 'Acima do combinado', shortLabel: 'Acima', tone: 'average', help: 'Recebeu mais do que o combinado.' },
  { value: 'sem-preco', label: 'Sem preço cadastrado', shortLabel: 'Sem preço', tone: 'neutral', help: 'Falta o preço negociado de algum procedimento na data da cirurgia.' },
  { value: 'sem-valor-pago', label: 'Pago sem valor', shortLabel: 'Pago sem valor', tone: 'neutral', help: 'Está marcada como paga, mas sem um valor em reais.' },
  { value: 'em-aberto', label: 'Ainda não paga', shortLabel: 'Ainda não paga', tone: 'neutral', help: 'A comparação acontece quando o pagamento for registrado.' },
];

export const getAgreedSituation = (value: SituacaoCombinado) => AGREED_SITUATIONS.find((item) => item.value === value) ?? AGREED_SITUATIONS[4];

/** Mesmos perfis da política TabelaPrecoVisualizar da API; a Equipe não vê valores negociados. */
export const canViewAgreedValues = (profileId: number) =>
  [ADMIN_PROFILE_ID, MEDICAL_PROFILE_ID, CONTROLLER_PROFILE_ID, SUPER_ADMIN_PROFILE_ID].includes(profileId);
export const canManageAgreedValues = (profileId: number) => profileId === ADMIN_PROFILE_ID || profileId === SUPER_ADMIN_PROFILE_ID;

export function isPagoXCombinado(value: unknown): value is PagoXCombinado {
  return Boolean(value) && typeof value === 'object' && Array.isArray((value as PagoXCombinado).itens)
    && typeof (value as PagoXCombinado).total?.combinado === 'number';
}

const isCompared = (item: PagoXCombinadoItem) => item.diferenca != null;

export function matchesAgreedSituation(item: PagoXCombinadoItem | undefined, situation?: SituacaoCombinado | '') {
  return !situation || item?.situacao === situation;
}

/** "R$ 500,00 a menos", "R$ 200,00 a mais" ou "Sem diferença"; nulo quando não houve comparação. */
export function describeAgreedDifference(item: PagoXCombinadoItem) {
  if (item.diferenca == null) return null;
  if (item.diferenca === 0) return 'Sem diferença';
  return `${formatCurrency(Math.abs(item.diferenca))} a ${item.diferenca > 0 ? 'menos' : 'mais'}`;
}

/** Mesma soma da API, sobre as cirurgias que estão na tela (filtros do navegador). */
export function summarizeAgreedValues(items: PagoXCombinadoItem[]): PagoXCombinadoResumo {
  const compared = items.filter(isCompared);
  const sum = (values: PagoXCombinadoItem[], read: (item: PagoXCombinadoItem) => number) =>
    Math.round(values.reduce((total, item) => total + read(item) * 100, 0)) / 100;
  const count = (situation: SituacaoCombinado) => items.filter((item) => item.situacao === situation).length;
  return {
    comparadas: compared.length,
    abaixoDoCombinado: count('abaixo'),
    semPreco: count('sem-preco'),
    semValorPago: count('sem-valor-pago'),
    emAberto: count('em-aberto'),
    combinado: sum(compared, (item) => item.combinado ?? 0),
    pago: sum(compared, (item) => item.pago ?? 0),
    explicadoPorGlosa: sum(compared, (item) => item.explicadaPorGlosa),
    semExplicacao: sum(compared, (item) => item.semExplicacao),
    pagoAMais: sum(compared.filter((item) => item.situacao === 'acima'), (item) => -(item.diferenca ?? 0)),
  };
}

export type MissingPrice = { convenio: string; codigo: string | null; procedimento: string; cirurgias: number };

/** Preços que faltam cadastrar, do que mais aparece para o que menos aparece. Particular não tem tabela. */
export function getMissingPrices(items: PagoXCombinadoItem[]): MissingPrice[] {
  const missing = new Map<string, MissingPrice>();
  for (const item of items) {
    if (item.situacao !== 'sem-preco' || item.convenioId == null) continue;
    const seen = new Set<string>();
    for (const procedure of item.procedimentos) {
      const key = `${item.convenioId}|${procedure.codigo ?? procedure.procedimento}`;
      if (procedure.preco != null || seen.has(key)) continue;
      seen.add(key);
      const current = missing.get(key);
      if (current) current.cirurgias += 1;
      else missing.set(key, { convenio: item.convenio, codigo: procedure.codigo, procedimento: procedure.procedimento, cirurgias: 1 });
    }
  }
  return [...missing.values()].sort((left, right) => right.cirurgias - left.cirurgias || left.convenio.localeCompare(right.convenio, 'pt-BR'));
}

export function getAgreedValueChips(filters: AgreedValueFilters) {
  const chips: Array<{ key: keyof AgreedValueFilters; label: string }> = [];
  if (filters.modeloCalculo) chips.push({ key: 'modeloCalculo', label: `Cálculo: ${getCalculationModel(filters.modeloCalculo).short}` });
  if (filters.situacaoCombinado) chips.push({ key: 'situacaoCombinado', label: `Pago x combinado: ${getAgreedSituation(filters.situacaoCombinado).label}` });
  return chips;
}

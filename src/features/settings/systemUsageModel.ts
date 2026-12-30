import type { PlatformUsageDay, PlatformUsageItem } from '../../services';

export const USAGE_PERIODS = [30, 90, 365] as const;
export type UsagePeriod = typeof USAGE_PERIODS[number];
export type UsageTypeFilter = 'todos' | 'tela' | 'acao';
export const STALE_DAYS = 30;

const pad = (value: number) => String(value).padStart(2, '0');

export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Data "aaaa-mm-dd" da API, sem fuso: a conversão por Date deslocaria o dia.
export function parseIsoDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDay(value: string) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

export function formatShortDay(value: string) {
  const [, month, day] = value.split('-');
  return `${day}/${month}`;
}

export function periodStart(period: UsagePeriod, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (period - 1));
  return toIsoDate(start);
}

export type UsageBucket = { inicio: string; fim: string; total: number };

// Série contínua (dias sem uso entram com zero). Acima de 90 dias agrupa por semana para as barras caberem.
export function buildBuckets(days: PlatformUsageDay[], inicio: string, fim: string): UsageBucket[] {
  const totals = new Map(days.map((item) => [item.dia, item.total]));
  const daily: UsageBucket[] = [];
  for (let cursor = parseIsoDate(inicio); toIsoDate(cursor) <= fim; cursor.setDate(cursor.getDate() + 1)) {
    const dia = toIsoDate(cursor);
    daily.push({ inicio: dia, fim: dia, total: totals.get(dia) ?? 0 });
  }
  if (daily.length <= 90) return daily;
  const weekly: UsageBucket[] = [];
  for (let index = 0; index < daily.length; index += 7) {
    const week = daily.slice(index, index + 7);
    weekly.push({ inicio: week[0].inicio, fim: week[week.length - 1].fim, total: week.reduce((sum, item) => sum + item.total, 0) });
  }
  return weekly;
}

export function bucketLabel(bucket: UsageBucket) {
  return bucket.inicio === bucket.fim ? formatDay(bucket.inicio) : `${formatShortDay(bucket.inicio)} a ${formatDay(bucket.fim)}`;
}

export function isStale(item: PlatformUsageItem) {
  return item.diasSemUso == null || item.diasSemUso >= STALE_DAYS;
}

export function lastUseLabel(item: PlatformUsageItem) {
  if (!item.ultimoUso || item.diasSemUso == null) return 'Sem registro';
  if (item.diasSemUso === 0) return 'Hoje';
  if (item.diasSemUso === 1) return 'Ontem';
  return `Há ${item.diasSemUso} dias`;
}

export function filterItems(items: PlatformUsageItem[], type: UsageTypeFilter, onlyStale: boolean) {
  return items.filter((item) => (type === 'todos' || item.tipo === type) && (!onlyStale || isStale(item)));
}

export type UsageSortField = 'nome' | 'tipo' | 'total' | 'variacao' | 'ultimoUso';
export type UsageSortDirection = 'asc' | 'desc';

// Primeiro clique: nome e tipo em ordem alfabética; acessos e último uso do maior/mais recente para o menor.
export function defaultUsageDirection(field: UsageSortField): UsageSortDirection {
  return field === 'nome' || field === 'tipo' ? 'asc' : 'desc';
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

// "Sem registro" fica sempre no fim, em qualquer direção; empates seguem pelo nome.
export function sortUsageItems(items: PlatformUsageItem[], field: UsageSortField, direction: UsageSortDirection) {
  const factor = direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    let result = 0;
    if (field === 'nome') result = collator.compare(a.nome, b.nome);
    else if (field === 'tipo') result = collator.compare(a.tipo, b.tipo);
    else if (field === 'total') result = a.total - b.total;
    else if (field === 'variacao') result = (a.total - a.totalAnterior) - (b.total - b.totalAnterior);
    else {
      if (a.diasSemUso == null || b.diasSemUso == null) {
        if (a.diasSemUso == null && b.diasSemUso == null) return collator.compare(a.nome, b.nome);
        return a.diasSemUso == null ? 1 : -1;
      }
      result = b.diasSemUso - a.diasSemUso;
    }
    return result * factor || collator.compare(a.nome, b.nome);
  });
}

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function matchesSearch(item: PlatformUsageItem, term: string) {
  return !term.trim() || normalize(item.nome).includes(normalize(term.trim()));
}

export function shareLabel(total: number, overall: number) {
  if (!overall || !total) return '0%';
  const share = (total / overall) * 100;
  return share < 1 ? '<1%' : `${Math.round(share)}%`;
}

export type UsageDelta = { label: string; tone: 'up' | 'down' | 'flat' | 'new'; description: string };

// Variação contra o período anterior de mesmo tamanho. Sem base (anterior zero) não há percentual: vira "Novo".
export function usageDelta(current: number, previous: number): UsageDelta {
  if (!previous) {
    return current
      ? { label: 'Novo', tone: 'new', description: 'Sem uso no período anterior' }
      : { label: '—', tone: 'flat', description: 'Sem uso nos dois períodos' };
  }
  const change = Math.round(((current - previous) / previous) * 100);
  const before = `${previous.toLocaleString('pt-BR')} no período anterior`;
  if (change === 0) return { label: 'Estável', tone: 'flat', description: before };
  return { label: `${change > 0 ? '+' : '−'}${Math.abs(change)}%`, tone: change > 0 ? 'up' : 'down', description: before };
}

export const MIN_HISTORY_DAYS = 30;

// Dias com dados guardados (do primeiro registro até hoje, inclusive); nulo se nada foi contado.
export function historyDays(primeiroRegistro: string | null, hoje: string) {
  if (!primeiroRegistro) return null;
  return Math.round((parseIsoDate(hoje).getTime() - parseIsoDate(primeiroRegistro).getTime()) / 86_400_000) + 1;
}

export function hasShortHistory(primeiroRegistro: string | null, hoje: string) {
  const days = historyDays(primeiroRegistro, hoje);
  return days == null || days < MIN_HISTORY_DAYS;
}

export type UsageClinicShare = { clinicaId: number; nome: string; total: number };

// Quebra por clínica com nome; clínica fora da lista (inativa ou removida) aparece pelo número.
export function clinicBreakdown(item: PlatformUsageItem, clinicas: Array<{ id: number; nome: string }>): UsageClinicShare[] {
  const names = new Map(clinicas.map((clinic) => [clinic.id, clinic.nome]));
  return item.porClinica
    .map((entry) => ({ clinicaId: entry.clinicaId, nome: names.get(entry.clinicaId) ?? `Clínica ${entry.clinicaId}`, total: entry.total }))
    .sort((a, b) => b.total - a.total || collator.compare(a.nome, b.nome));
}

export const USAGE_PAGE_SIZES = [20, 50, 100] as const;

// Fatia da página pedida; a página é limitada ao total (filtro que reduz a lista não deixa a tela vazia).
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return { page: current, totalPages, rows: items.slice((current - 1) * pageSize, current * pageSize) };
}

export type BucketSortField = 'periodo' | 'acessos';

// Tabela de dados do gráfico: padrão do período mais recente para o mais antigo; empate em acessos segue pelo mais recente.
export function sortBuckets(buckets: UsageBucket[], field: BucketSortField, direction: UsageSortDirection) {
  const factor = direction === 'asc' ? 1 : -1;
  return [...buckets].sort((a, b) => {
    const byDate = a.inicio.localeCompare(b.inicio);
    if (field === 'periodo') return byDate * factor;
    return (a.total - b.total) * factor || -byDate;
  });
}

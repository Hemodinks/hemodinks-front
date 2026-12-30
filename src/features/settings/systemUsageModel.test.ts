import { describe, expect, it } from 'vitest';
import type { PlatformUsageItem } from '../../services';
import {
  bucketLabel, buildBuckets, clinicBreakdown, filterItems, hasShortHistory, historyDays, lastUseLabel, matchesSearch, periodStart, shareLabel,
  paginate, sortBuckets, usageDelta,
} from './systemUsageModel';

const item = (chave: string, tipo: 'tela' | 'acao', diasSemUso: number | null): PlatformUsageItem => ({
  chave, tipo, nome: chave, total: 1, totalAnterior: 0, ultimoUso: diasSemUso == null ? null : '2026-12-01', diasSemUso, porDia: [], porClinica: [],
});

describe('comparação, histórico e clínicas', () => {
  it('calcula a variação contra o período anterior', () => {
    expect(usageDelta(15, 10)).toMatchObject({ label: '+50%', tone: 'up' });
    expect(usageDelta(5, 10)).toMatchObject({ label: '−50%', tone: 'down', description: '10 no período anterior' });
    expect(usageDelta(10, 10)).toMatchObject({ label: 'Estável', tone: 'flat' });
    expect(usageDelta(3, 0)).toMatchObject({ label: 'Novo', tone: 'new' });
    expect(usageDelta(0, 0)).toMatchObject({ label: '—', tone: 'flat' });
  });

  it('conta os dias com dados e marca histórico curto abaixo de 30 dias', () => {
    expect(historyDays(null, '2026-12-17')).toBeNull();
    expect(historyDays('2026-12-17', '2026-12-17')).toBe(1);
    expect(hasShortHistory('2026-11-18', '2026-12-17')).toBe(false);
    expect(hasShortHistory('2026-11-19', '2026-12-17')).toBe(true);
    expect(hasShortHistory(null, '2026-12-17')).toBe(true);
  });

  it('dá nome às clínicas e ordena da que mais usou', () => {
    const value = { ...item('tela:x', 'tela', 0), porClinica: [{ clinicaId: 1, total: 2 }, { clinicaId: 9, total: 7 }] };
    expect(clinicBreakdown(value, [{ id: 1, nome: 'Padrão' }])).toEqual([
      { clinicaId: 9, nome: 'Clínica 9', total: 7 },
      { clinicaId: 1, nome: 'Padrão', total: 2 },
    ]);
  });
});

describe('system usage model', () => {
  it('fills missing days with zero and groups long periods by week', () => {
    const daily = buildBuckets([{ dia: '2026-12-02', total: 4 }], '2026-12-01', '2026-12-03');
    expect(daily.map((bucket) => bucket.total)).toEqual([0, 4, 0]);
    expect(bucketLabel(daily[1])).toBe('02/12/2026');

    const weekly = buildBuckets([{ dia: '2026-01-01', total: 2 }, { dia: '2026-01-03', total: 3 }], '2026-01-01', '2026-12-31');
    expect(weekly).toHaveLength(53);
    expect(weekly[0]).toEqual({ inicio: '2026-01-01', fim: '2026-01-07', total: 5 });
    expect(bucketLabel(weekly[0])).toBe('01/01 a 07/01/2026');
  });

  it('computes the period start in local days', () => {
    expect(periodStart(30, new Date(2026, 11, 17, 23, 30))).toBe('2026-11-18');
    expect(periodStart(365, new Date(2026, 11, 17))).toBe('2025-12-18');
  });

  it('labels the last use and filters stale items by type', () => {
    expect(lastUseLabel(item('a', 'tela', 0))).toBe('Hoje');
    expect(lastUseLabel(item('a', 'tela', 1))).toBe('Ontem');
    expect(lastUseLabel(item('a', 'tela', 45))).toBe('Há 45 dias');
    expect(lastUseLabel(item('a', 'tela', null))).toBe('Sem registro');
    const items = [item('recente', 'tela', 3), item('parada', 'tela', 30), item('nunca', 'acao', null)];
    expect(filterItems(items, 'todos', true).map((entry) => entry.chave)).toEqual(['parada', 'nunca']);
    expect(filterItems(items, 'acao', false).map((entry) => entry.chave)).toEqual(['nunca']);
  });

  it('formats the share of the total and searches ignoring accents and case', () => {
    expect(shareLabel(8, 9)).toBe('89%');
    expect(shareLabel(1, 300)).toBe('<1%');
    expect(shareLabel(0, 9)).toBe('0%');
    expect(shareLabel(3, 0)).toBe('0%');
    expect(matchesSearch({ ...item('x', 'acao', 1), nome: 'Agenda e notificações' }, 'NOTIFICACOES')).toBe(true);
    expect(matchesSearch({ ...item('x', 'acao', 1), nome: 'Pacientes' }, 'agenda')).toBe(false);
  });
});

describe('paginação e ordenação da tabela de dados', () => {
  it('limita a página ao total', () => {
    const items = Array.from({ length: 45 }, (_, index) => index);
    expect(paginate(items, 3, 20)).toEqual({ page: 3, totalPages: 3, rows: [40, 41, 42, 43, 44] });
    expect(paginate(items, 9, 20).page).toBe(3);
    expect(paginate([], 2, 20)).toEqual({ page: 1, totalPages: 1, rows: [] });
  });

  it('ordena por período ou por acessos, com empate pelo mais recente', () => {
    const buckets = [
      { inicio: '2026-12-01', fim: '2026-12-01', total: 2 },
      { inicio: '2026-12-03', fim: '2026-12-03', total: 2 },
      { inicio: '2026-12-02', fim: '2026-12-02', total: 5 },
    ];
    expect(sortBuckets(buckets, 'periodo', 'desc').map((item) => item.inicio)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
    expect(sortBuckets(buckets, 'periodo', 'asc').map((item) => item.inicio)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(sortBuckets(buckets, 'acessos', 'desc').map((item) => item.inicio)).toEqual(['2026-12-02', '2026-12-03', '2026-12-01']);
    expect(sortBuckets(buckets, 'acessos', 'asc').map((item) => item.inicio)).toEqual(['2026-12-03', '2026-12-01', '2026-12-02']);
  });
});

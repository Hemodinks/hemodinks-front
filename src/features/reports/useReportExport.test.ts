import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { basePaciente } from '../../test/appTestData';
import { buildBillingRecords } from '../billing/billingUtils';
import { downloadBlob } from '../../shared/utils/downloadFile';
import { resolveReportIdentity } from '../../shared/export/reportIdentity';
import { emptyReportFilters } from './reportFilters';
import { describeAgreedRecord, describeAgreedValues, useReportExport } from './useReportExport';

vi.mock('../../shared/utils/downloadFile', () => ({ downloadBlob: vi.fn() }));
vi.mock('../../shared/export/reportIdentity', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../shared/export/reportIdentity')>(),
  resolveReportIdentity: vi.fn(),
}));

const records = buildBillingRecords([basePaciente]).map((record) => ({ ...record, teamNames: [], medicalGroupNames: [] }));
const identity = { clinicName: 'Clínica A', title: 'Relatório', generatedAt: new Date('2026-12-10T12:00:00'), primaryColor: '#14877D', logo: null, contextLines: [] };

describe('exportação mantém o escopo da consulta', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.mocked(resolveReportIdentity).mockResolvedValue(identity); });

  it.each(['complete', 'synthetic'] as const)('gera XLSX no formato %s selecionado pelo usuário', async (level) => {
    const { result } = renderHook(() => useReportExport(records, 'Clínica A', 'token-a', emptyReportFilters));
    expect(result.current.exportDetailLevel).toBe('complete');
    act(() => result.current.setExportDetailLevel(level));
    await act(async () => { await result.current.handleExport('xlsx'); });
    const content = new TextDecoder().decode(await (vi.mocked(downloadBlob).mock.calls[0][0] as Blob).arrayBuffer());
    expect(content.includes('Detalhamento de pendências')).toBe(level === 'complete');
    expect(content).toContain('Paciente Hemodinks');
  });

  it.each(['filter', 'session', 'unmount'] as const)('cancela geração atrasada após mudança de %s', async (change) => {
    let finish!: (value: typeof identity) => void;
    vi.mocked(resolveReportIdentity).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    const { result, rerender, unmount } = renderHook(({ token, filters }) => useReportExport(records, 'Clínica A', token, filters), {
      initialProps: { token: 'token-a', filters: emptyReportFilters },
    });
    let pending!: Promise<void>;
    act(() => { pending = result.current.handleExport('xlsx'); });
    if (change === 'unmount') unmount();
    else rerender({ token: change === 'session' ? 'token-b' : 'token-a', filters: change === 'filter' ? { ...emptyReportFilters, status: 'pending' } : emptyReportFilters });
    await act(async () => { finish(identity); await pending; });
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it.each(['bulk', 'individual'] as const)('impede duas gerações no mesmo render: bulk + %s', async kind => {
    const { result } = renderHook(() => useReportExport(records, 'Clínica A', 'token-a', emptyReportFilters));
    await act(async () => { await Promise.all([result.current.handleExport('xlsx'), kind === 'bulk'
      ? result.current.handleExport('xlsx') : result.current.handleIndividualExport(records[0])]); });
    expect(downloadBlob).toHaveBeenCalledTimes(1);
    expect(resolveReportIdentity).toHaveBeenCalledTimes(1);
  });

  it.each(['filter', 'session', 'records'] as const)('não reativa geração antiga após %s mudar A → B → A', async change => {
    let finish!: (value: typeof identity) => void;
    vi.mocked(resolveReportIdentity).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const initialProps = { filters: emptyReportFilters, token: 'token-a', queryRecords: records };
    const { result, rerender } = renderHook(({ filters, token, queryRecords }) => useReportExport(queryRecords, 'Clínica A', token, filters), {
      initialProps,
    });
    let pending!: Promise<void>;
    act(() => { pending = result.current.handleExport('xlsx'); });
    rerender({ filters: change === 'filter' ? { ...emptyReportFilters, status: 'pending' } : emptyReportFilters,
      token: change === 'session' ? 'token-b' : 'token-a', queryRecords: change === 'records' ? [...records] : records });
    rerender(initialProps);
    await act(async () => { finish(identity); await pending; });
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it('não inicia arquivo enquanto a consulta está em atualização ou erro', async () => {
    const { result } = renderHook(() => useReportExport(records, 'Clínica A', 'token-a', emptyReportFilters, true));
    await act(async () => { await result.current.handleExport('xlsx'); await result.current.handleIndividualExport(records[0]); });
    expect(resolveReportIdentity).not.toHaveBeenCalled();
  });
});

// #541: todo arquivo diz o modelo usado; quem não vê valores negociados não recebe nada.
describe('modelo de cálculo nas exportações', () => {
  const agreed = { pacienteId: 10, paciente: 'Paciente', dataAtendimento: '2026-11-10', convenioId: 7, convenio: 'Unimed', situacao: 'abaixo' as const, combinado: 12000, pago: 10000, glosa: 1500,
    diferenca: 2000, explicadaPorGlosa: 1500, semExplicacao: 500, procedimentos: [{ codigo: '1', procedimento: 'Angiografia', preco: 4000, percentual: 50, valor: 2000 }] };
  const row = { ...records[0], agreed };
  const report = { modelo: 'soma-integral' as const, modeloPadrao: 'percentual-por-convenio' as const, percentualPadrao: 50, total: {} as never, convenios: [], itens: [agreed] };

  it('descreve modelo, origem e somas', () => {
    expect(describeAgreedValues([row], { allowed: true, report })[0]).toBe('Modelo de cálculo do combinado: Somar tudo a 100% (escolhido nesta consulta)');
    expect(describeAgreedValues([row], { allowed: true, report: { ...report, modelo: 'percentual-por-convenio' } })[0]).toContain('(padrão da clínica)');
    expect(describeAgreedRecord(row, { allowed: true, report }).join(' ').replace(/\s+/g, ' ')).toContain('1 - Angiografia: R$ 4.000,00 × 50% = R$ 2.000,00');
  });

  it('omite sem permissão e avisa quando não calculou', () => {
    expect(describeAgreedValues([row], { allowed: false, report })).toEqual([]);
    expect(describeAgreedRecord(row, { allowed: false, report })).toEqual([]);
    expect(describeAgreedValues([row], { allowed: true, report: null })).toEqual(['Pago x combinado: não calculado nesta exportação']);
  });
});

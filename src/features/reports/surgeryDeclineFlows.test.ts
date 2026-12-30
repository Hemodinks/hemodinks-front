import { describe, expect, it } from 'vitest';
import { basePaciente } from '../../test/appTestData';
import { buildListQueryParams } from '../../services/queryParams';
import { describeSurgeryStatus, deriveSurgeryStatus, getSurgeryStatus, getSurgeryStatusPillClass } from '../../shared/surgeryStatus';
import { buildBillingRecords, createEmptyBillingFilters, filterBillingRecords, summarizeBillingRecords } from '../billing/billingUtils';
import { buildBillingHistory } from '../billing/billingHistory';
import { emptyPacienteForm } from '../patients/patientUtils';
import { getPacienteExportRows, getPacienteFormExportRows } from '../patients/export/patientExportData';
import { emptyReportFilters, enrichReportRecords, filterReportRecords } from './reportFilters';
import { getReportExportRows } from './export/reportExportData';
import { getAuditActionLabel } from '../audit/auditLabels';

const declinada = { ...basePaciente, id: 302, statusCirurgia: 'Declinada' as const, dataAtendimento: null,
  dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: 'SemAutorizacaoConvenio' as const };

function records() {
  return enrichReportRecords(buildBillingRecords([
    { ...basePaciente, id: 301, statusCirurgia: 'NaoConsolidada', dataAtendimento: null },
    declinada,
    { ...basePaciente, id: 303, statusCirurgia: 'Consolidada', dataAtendimento: '2026-10-01T00:00:00' },
  ]), [], []);
}

describe('cirurgia declinada ("Paciente desistiu")', () => {
  it('deriva Declinada pela data do declínio; a consolidação vence', () => {
    expect(deriveSurgeryStatus(null, '2026-12-20')).toBe('Declinada');
    expect(deriveSurgeryStatus('2026-12-01', '2026-12-20')).toBe('Consolidada');
    expect(getSurgeryStatus({ dataAtendimento: null, dataDeclinio: '2026-12-20' })).toBe('Declinada');
    expect(getSurgeryStatusPillClass('Declinada')).toBe('declined');
    expect(getSurgeryStatusPillClass('NaoConsolidada')).toBe('warning');
    expect(describeSurgeryStatus(declinada)).toBe('Declinada (Sem autorização do convênio)');
    expect(describeSurgeryStatus({ statusCirurgia: 'NaoConsolidada' })).toBe('Não consolidada');
    expect(describeSurgeryStatus({ dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: 'Outro', descricaoMotivoDeclinio: ' Mudou de cidade ' }))
      .toBe('Declinada (Outro motivo: Mudou de cidade)');
  });

  it('filtra Declinadas no faturamento, nos relatórios e na API', () => {
    const ids = (items: { id: number }[]) => items.map((item) => item.id).sort();
    const all = records();
    expect(ids(filterBillingRecords(all, { ...createEmptyBillingFilters(), statusCirurgia: 'Declinada' }))).toEqual([302]);
    expect(ids(filterBillingRecords(all, { ...createEmptyBillingFilters(), statusCirurgia: 'NaoConsolidada' }))).toEqual([301]);
    expect(ids(filterReportRecords(all, { ...emptyReportFilters, statusCirurgia: 'Declinada' }))).toEqual([302]);
    expect(buildListQueryParams({ statusCirurgia: 'Declinada' })?.toString()).toBe('statusCirurgia=Declinada');
  });

  it('não conta a declinada como pendência nem como cadastro a corrigir no histórico', () => {
    const all = records();
    const semValor = all.filter((record) => record.id !== 303).map((record) => ({ ...record, status: 'missing' as const, pendingChecklistItems: 2 }));
    expect(summarizeBillingRecords(semValor)).toMatchObject({ totalRecords: 2, missingAmountCount: 1, recordsWithPendingItems: 1 });
    expect(buildBillingHistory(all).recordsWithoutAttendanceDate.map((record) => record.id)).toEqual([301]);
  });

  it('exporta "Declinada" com o motivo nos relatórios, na listagem e na ficha', () => {
    const selected = filterReportRecords(records(), { ...emptyReportFilters, statusCirurgia: 'Declinada' });
    expect(getReportExportRows(selected)[0]['Status da cirurgia']).toBe('Declinada (Sem autorização do convênio)');
    expect(getPacienteExportRows([declinada])[0]['Status da cirurgia']).toBe('Declinada (Sem autorização do convênio)');
    expect(getPacienteFormExportRows({ ...emptyPacienteForm, dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: 'Obito' })[0]['Status da cirurgia'])
      .toBe('Declinada (Óbito)');
  });

  it('nomeia as ações de declínio na auditoria', () => {
    expect(getAuditActionLabel('paciente.declinar')).toBe('Marcou a cirurgia como declinada');
    expect(getAuditActionLabel('paciente.desfazer-declinio')).toBe('Desfez o declínio da cirurgia');
  });
});

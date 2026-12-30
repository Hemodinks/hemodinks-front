import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import { downloadBlob } from '../../../shared/utils/downloadFile';
import { resolveReportIdentity } from '../../../shared/export/reportIdentity';
import { advanceSessionEpoch } from '../../../services/sessionEpoch';
import { buildBillingRecords } from '../../billing/billingUtils';
import { basePaciente } from '../../../test/appTestData';
import type { ReportRecord } from '../reportTypes';
import { exportReport } from './reportExporter';

const captured = vi.hoisted(() => ({ documents: [] as Array<{ getNumberOfPages(): number; output(type: 'arraybuffer'): ArrayBuffer }>, save: vi.fn() }));
vi.mock('jspdf', async () => {
  const actual = await vi.importActual<typeof import('jspdf')>('jspdf');
  return { ...actual, jsPDF: function (...args: ConstructorParameters<typeof actual.jsPDF>) {
    const document = new actual.jsPDF(...args);
    document.save = captured.save;
    captured.documents.push(document);
    return document;
  } };
});
vi.mock('../../../shared/utils/downloadFile', () => ({ downloadBlob: vi.fn() }));
vi.mock('../../../shared/export/reportIdentity', async () => ({
  ...await vi.importActual('../../../shared/export/reportIdentity'),
  resolveReportIdentity: vi.fn(async (options) => ({ ...options, generatedAt: new Date('2026-10-14T12:00:00Z'), primaryColor: '#14877D', logo: null })),
}));

function record(id = 42): ReportRecord {
  return { ...buildBillingRecords([{ ...basePaciente, id, statusPago: true }])[0], teamNames: [], medicalGroupNames: [], pendingChecklistItems: 5,
    billingChecklist: Array.from({ length: 5 }, (_, index) => ({ label: `Item ${index + 1}`, status: index % 2 ? 'warning' : 'missing', value: `Descrição ${index + 1}`, hint: `Motivo real ${index + 1}` })),
  };
}

describe('exportação sintética e completa da consulta', () => {
  beforeEach(() => { vi.clearAllMocks(); captured.documents.length = 0; });

  it.each(['synthetic', 'complete'] as const)('XLSX %s preserva ordem e distingue cinco itens de zero pagamentos pendentes', async (detailLevel) => {
    await exportReport({ format: 'xlsx', records: [record(42), record(7)], companyName: 'Clínica', detailLevel, contextLines: ['Filtro: cirurgião selecionado'] });
    const blob = vi.mocked(downloadBlob).mock.calls[0][0] as Blob;
    const content = new TextDecoder().decode(await blob.arrayBuffer());
    expect(content).toContain('sheet name="Atendimentos"');
    expect(content).toContain('Pagamentos pendentes: 0');
    expect(content).toContain('Itens pendentes do checklist: 10');
    expect(content).toContain('Filtro: cirurgião selecionado');
    if (detailLevel === 'complete') {
      expect(content).toContain('Detalhamento de pendências');
      expect(content.match(/Motivo real /g)).toHaveLength(10);
      expect(content.indexOf('>42<')).toBeLessThan(content.indexOf('>7<'));
    } else {
      expect(content).not.toContain('Motivo real');
      expect(content).not.toContain('Detalhamento de pendências');
    }
  });

  it.each(['synthetic', 'complete'] as const)('inclui classificação e resumo por atendimento em PDF/XLSX %s', async (detailLevel) => {
    const urgent = { ...record(173), paciente: { ...basePaciente, tipoCirurgia: 'Urgencia' as const } };
    await exportReport({ format: 'xlsx', records: [urgent], companyName: 'Clínica', detailLevel });
    const blob = vi.mocked(downloadBlob).mock.calls[0][0] as Blob;
    const content = new TextDecoder().decode(await blob.arrayBuffer());
    expect(content).toContain('Resumo por tipo de cirurgia');
    expect(content).toContain('Tipo de cirurgia');
    expect(content).toContain('Urgência');
    expect(content).not.toContain('Eletiva');
    await exportReport({ format: 'pdf', records: [urgent], companyName: 'Clínica', detailLevel });
    const pdf = new TextDecoder('windows-1252').decode(captured.documents[0].output('arraybuffer'));
    expect(pdf).toContain('Tipo de cirurgia');
    expect(pdf).toContain('Urgência');
    expect(pdf).not.toContain('Eletiva');
  });

  it.each([true, false])('pago x combinado só entra no arquivo quando permitido (%s)', async (includeAgreedValues) => {
    const agreed = { pacienteId: 42, situacao: 'abaixo', combinado: 12000, pago: 10000, glosa: 1500, diferenca: 2000, explicadaPorGlosa: 1500, semExplicacao: 500, procedimentos: [] };
    const records = [{ ...record(), agreed } as unknown as ReportRecord];
    await exportReport({ format: 'xlsx', records, companyName: 'Clínica', includeAgreedValues });
    const xlsx = new TextDecoder().decode(await (vi.mocked(downloadBlob).mock.calls[0][0] as Blob).arrayBuffer());
    await exportReport({ format: 'pdf', records, companyName: 'Clínica', includeAgreedValues });
    const pdf = new TextDecoder('windows-1252').decode(captured.documents[0].output('arraybuffer'));
    for (const content of [xlsx, pdf]) {
      expect(content.includes('Abaixo do combinado')).toBe(includeAgreedValues);
      expect(content.includes('Valor combinado')).toBe(includeAgreedValues);
    }
  });

  it('Completo é padrão e informa atendimento sem itens sem linha fictícia de pendência', async () => {
    await exportReport({ format: 'xlsx', records: [{ ...record(), billingChecklist: [], pendingChecklistItems: 0 }], companyName: 'Clínica' });
    const blob = vi.mocked(downloadBlob).mock.calls[0][0] as Blob;
    const content = new TextDecoder().decode(await blob.arrayBuffer());
    expect(content).toContain('Nenhuma pendência encontrada no checklist da consulta.');
    expect(content).toContain('1 atendimento(s)');
    expect(content).not.toContain('Motivo real');
  });

  it.each(['synthetic', 'complete'] as const)('gera PDF %s real com itens apenas no anexo completo e paginação extensa', async (detailLevel) => {
    void jsPDF;
    const records = Array.from({ length: 80 }, (_, index) => record(index + 1));
    await exportReport({ format: 'pdf', records, companyName: 'Clínica', detailLevel });
    const document = captured.documents[0];
    expect(document.getNumberOfPages()).toBeGreaterThan(1);
    const content = new TextDecoder().decode(document.output('arraybuffer'));
    expect(content.includes('Motivo real')).toBe(detailLevel === 'complete');
    expect(content.match(/Motivo real /g)?.length ?? 0).toBe(detailLevel === 'complete' ? 400 : 0);
    expect(captured.save).toHaveBeenCalledOnce();
  });

  it('PDF completo de atendimento sem itens informa ausência sem adicionar página vazia', async () => {
    await exportReport({ format: 'pdf', records: [{ ...record(), billingChecklist: [], pendingChecklistItems: 0 }], companyName: 'Clínica' });
    const document = captured.documents[0];
    expect(document.getNumberOfPages()).toBe(1);
    expect(new TextDecoder().decode(document.output('arraybuffer'))).toContain('Nenhuma pend');
  });

  it('não salva PDF se a consulta for invalidada durante a geração', async () => {
    const shouldContinue = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    await exportReport({ format: 'pdf', records: [record()], companyName: 'Clínica', shouldContinue });
    expect(captured.save).not.toHaveBeenCalled();
  });

  it.each(['xlsx', 'pdf'] as const)('cancela %s se sessão mudar enquanto carrega identidade', async (format) => {
    const original = vi.mocked(resolveReportIdentity).getMockImplementation()!;
    vi.mocked(resolveReportIdentity).mockImplementationOnce(async (...args) => { advanceSessionEpoch(); return original(...args); });
    await exportReport({ format, records: [record()], companyName: 'Clínica' });
    expect(downloadBlob).not.toHaveBeenCalled();
    expect(captured.save).not.toHaveBeenCalled();
  });

  it('cancela a exportação quando a consulta deixa de ser válida', async () => {
    await exportReport({ format: 'xlsx', records: [record()], companyName: 'Clínica', shouldContinue: () => false });
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it.each(['xlsx', 'pdf'] as const)('mantém uma cópia coerente de resumo, linhas e checklist em %s durante um await', async format => {
    const original = vi.mocked(resolveReportIdentity).getMockImplementation()!;
    let finish!: () => void;
    vi.mocked(resolveReportIdentity).mockImplementationOnce(options => new Promise(resolve => {
      finish = () => { void original(options).then(resolve); };
    }));
    const source = [{ ...record(), patientName: 'Consulta Original' }];
    const pending = exportReport({ format, records: source, companyName: 'Clínica' });
    source[0].patientName = 'Consulta Alterada';
    source[0].billingChecklist[0].hint = 'Motivo alterado';
    source.push(record(8));
    finish();
    await pending;
    const raw = format === 'xlsx'
      ? new TextDecoder().decode(await (vi.mocked(downloadBlob).mock.calls[0][0] as Blob).arrayBuffer())
      : new TextDecoder('windows-1252').decode(captured.documents[0].output('arraybuffer'));
    const content = format === 'pdf' ? [...raw.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)]
      .map(match => match[1].replace(/\\([()\\])/g, '$1')).join(' ') : raw;
    expect(content).toContain('Consulta Original');
    expect(content).toContain('1 atendimento(s)');
    expect(content).not.toContain('Consulta Alterada');
    expect(content).not.toContain('Motivo alterado');
  });
});

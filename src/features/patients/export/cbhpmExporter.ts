import type { CbhpmGeral, CbhpmListQuery } from '../../../types';
import { getCbhpmGeral } from '../../../services';
import { sessionEpoch } from '../../../services/sessionEpoch';
import { downloadBlob } from '../../../shared/utils/downloadFile';
import { formatCurrency } from '../../../shared/utils/formatters';
import { addPdfReportFooters, getPdfReportPageHooks, getPdfReportTableStyles, PDF_REPORT_BODY_START } from '../../../shared/export/pdfReport';
import { normalizeReportValue, resolveReportIdentity, type ReportIdentity } from '../../../shared/export/reportIdentity';
import { createReportXlsxBlob, type ReportExportRow } from '../../../shared/export/xlsxReport';
import { normalizeCbhpmCodigo } from '../patientUtils';

export type CbhpmExportFormat = 'pdf' | 'xlsx';

// A tabela inteira tem ~4,9 mil linhas: cabe com folga. Passou disso, pede filtro em vez de gerar arquivo enorme.
export const CBHPM_EXPORT_MAX_ROWS = 5000;
const PAGE_SIZE = 100;

export const CBHPM_EXPORT_HEADERS = ['Código', 'Procedimento', 'Porte', 'Custo operacional', 'Valor referência'] as const;

export class CbhpmExportError extends Error {}

type CbhpmExportQuery = Omit<CbhpmListQuery, 'page' | 'pageSize'>;

// Busca todas as páginas com os filtros e a ordenação da consulta, uma de cada vez (o limite por usuário é por minuto).
export async function fetchCbhpmForExport(token: string, query: CbhpmExportQuery, isCurrent: () => boolean = () => true) {
  const items: CbhpmGeral[] = [];
  const seen = new Set<number>();
  let expected: number | null = null;
  for (let page = 1; ; page += 1) {
    const result = await getCbhpmGeral(token, { ...query, page, pageSize: PAGE_SIZE });
    if (!isCurrent()) return null;
    expected ??= result.totalItems;
    if (result.totalItems > CBHPM_EXPORT_MAX_ROWS) {
      throw new CbhpmExportError(`A consulta tem ${result.totalItems.toLocaleString('pt-BR')} procedimentos. Aplique um filtro para exportar até ${CBHPM_EXPORT_MAX_ROWS.toLocaleString('pt-BR')}.`);
    }
    if (result.totalItems !== expected || result.items.some((item) => seen.has(item.id))) {
      throw new CbhpmExportError('A tabela mudou durante a exportação. Tente novamente.');
    }
    result.items.forEach((item) => { seen.add(item.id); items.push(item); });
    if (items.length >= expected || result.items.length === 0 || page >= result.totalPages) return items;
  }
}

const codeOf = (item: CbhpmGeral) => normalizeCbhpmCodigo(item.codigo) || item.codigo;

export function buildCbhpmExportRows(items: CbhpmGeral[]): ReportExportRow[] {
  return items.map((item) => ({
    Código: codeOf(item),
    Procedimento: item.procedimento,
    Porte: item.porte ?? '',
    'Custo operacional': item.custoOperacional ?? '',
    'Valor referência': item.valorReferencia ?? '',
  }));
}

async function createCbhpmPdf(items: CbhpmGeral[], identity: ReportIdentity) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const document = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const styles = getPdfReportTableStyles(identity);
  autoTableModule.default(document, {
    head: [[...CBHPM_EXPORT_HEADERS]],
    body: items.map((item) => [
      codeOf(item), item.procedimento, normalizeReportValue(item.porte),
      item.custoOperacional == null ? '' : formatCurrency(item.custoOperacional),
      item.valorReferencia == null ? '' : formatCurrency(item.valorReferencia),
    ]),
    startY: PDF_REPORT_BODY_START,
    columnStyles: {
      0: { cellWidth: 62 },
      2: { cellWidth: 40, halign: 'center' },
      3: { cellWidth: 70, halign: 'right' },
      4: { cellWidth: 70, halign: 'right' },
    },
    ...styles,
    styles: { ...styles.styles, fontSize: 7.5, cellPadding: 3 },
    ...getPdfReportPageHooks(document, identity),
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
  });
  addPdfReportFooters(document, identity);
  return document;
}

type ExportCbhpmOptions = {
  format: CbhpmExportFormat;
  query: CbhpmExportQuery;
  filterLines: string[];
  companyName: string;
  sessionToken: string;
};

// PDF ou planilha com a logomarca da clínica, com tudo o que bate com os filtros (não só a página visível).
export async function exportCbhpm({ format, query, filterLines, companyName, sessionToken }: ExportCbhpmOptions) {
  const epoch = sessionEpoch();
  const isCurrent = () => epoch === sessionEpoch();
  const items = await fetchCbhpmForExport(sessionToken, query, isCurrent);
  if (!items || !isCurrent()) return;
  const identity = await resolveReportIdentity({
    clinicName: companyName,
    title: 'Tabela CBHPM',
    sessionToken,
    contextLines: [`${items.length.toLocaleString('pt-BR')} procedimento(s)`, ...filterLines],
  });
  if (!isCurrent()) return;
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const fileName = `tabela-cbhpm-${day}.${format}`;
  if (format === 'xlsx') {
    const blob = createReportXlsxBlob(buildCbhpmExportRows(items), CBHPM_EXPORT_HEADERS, {
      sheetName: 'CBHPM', identity,
    });
    if (isCurrent()) downloadBlob(blob, fileName);
    return;
  }
  const document = await createCbhpmPdf(items, identity);
  if (isCurrent()) document.save(fileName);
}

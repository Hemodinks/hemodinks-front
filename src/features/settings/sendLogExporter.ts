import { getRegistrosEnvio, type RegistroEnvioItem, type RegistrosEnvioQuery } from '../../services';
import { sessionEpoch } from '../../services/sessionEpoch';
import { downloadBlob } from '../../shared/utils/downloadFile';
import { addPdfReportFooters, getPdfReportPageHooks, getPdfReportTableStyles, PDF_REPORT_BODY_START } from '../../shared/export/pdfReport';
import { resolveReportIdentity, type ReportIdentity } from '../../shared/export/reportIdentity';
import { createReportXlsxBlob, type ReportExportRow } from '../../shared/export/xlsxReport';
import type { ClockTimeZone } from '../clock/clockTime';
import { CANAIS, TIPOS, destinatarioLabel, formatSendLogDate, motivoLabel, remetenteLabel, situacaoLabel } from './sendLogLabels';

export type SendLogExportFormat = 'pdf' | 'xlsx';

// 90 dias de retenção cabem com folga; acima disso pede filtro em vez de gerar arquivo enorme.
export const SEND_LOG_EXPORT_MAX_ROWS = 5000;
const PAGE_SIZE = 100;

export const SEND_LOG_EXPORT_HEADERS = ['Data e hora', 'Canal', 'Tipo', 'Remetente', 'Destinatário', 'E-mail', 'Situação', 'Motivo', 'Enviado em'] as const;

export class SendLogExportError extends Error {}

type ExportQuery = Omit<RegistrosEnvioQuery, 'page' | 'pageSize'>;
type DateOptions = { timeZone?: ClockTimeZone; daylightSaving?: boolean };

// Todas as páginas com os filtros e a ordem da tela, uma de cada vez.
export async function fetchSendLogForExport(token: string, query: ExportQuery, isCurrent: () => boolean = () => true) {
  const items: RegistroEnvioItem[] = [];
  const seen = new Set<number>();
  for (let page = 1; ; page += 1) {
    const result = await getRegistrosEnvio(token, { ...query, page, pageSize: PAGE_SIZE });
    if (!isCurrent()) return null;
    if (result.totalItems > SEND_LOG_EXPORT_MAX_ROWS) {
      throw new SendLogExportError(`A consulta tem ${result.totalItems.toLocaleString('pt-BR')} envios. Aplique um filtro para exportar até ${SEND_LOG_EXPORT_MAX_ROWS.toLocaleString('pt-BR')}.`);
    }
    // Envio novo durante a exportação desloca as páginas: ignora repetidos em vez de duplicar linhas.
    result.items.forEach((item) => { if (!seen.has(item.id)) { seen.add(item.id); items.push(item); } });
    if (result.items.length === 0 || page >= result.totalPages) return items;
  }
}

function cells(item: RegistroEnvioItem, dates: DateOptions) {
  return [
    formatSendLogDate(item.criadoEmUtc, dates.timeZone, dates.daylightSaving), CANAIS[item.canal] ?? item.canal,
    TIPOS[item.tipo] ?? item.tipo, remetenteLabel(item), destinatarioLabel(item), item.destinatarioEmail ?? '',
    situacaoLabel(item), motivoLabel(item), formatSendLogDate(item.enviadoEmUtc, dates.timeZone, dates.daylightSaving),
  ];
}

export function buildSendLogExportRows(items: RegistroEnvioItem[], dates: DateOptions = {}): ReportExportRow[] {
  return items.map((item) => Object.fromEntries(SEND_LOG_EXPORT_HEADERS.map((header, index) => [header, cells(item, dates)[index]])));
}

async function createSendLogPdf(items: RegistroEnvioItem[], identity: ReportIdentity, dates: DateOptions) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const document = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const styles = getPdfReportTableStyles(identity);
  autoTableModule.default(document, {
    head: [[...SEND_LOG_EXPORT_HEADERS]],
    body: items.map((item) => cells(item, dates)),
    startY: PDF_REPORT_BODY_START,
    ...styles,
    styles: { ...styles.styles, fontSize: 7.5, cellPadding: 3 },
    ...getPdfReportPageHooks(document, identity),
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
  });
  addPdfReportFooters(document, identity);
  return document;
}

type ExportSendLogOptions = DateOptions & {
  format: SendLogExportFormat;
  query: ExportQuery;
  filterLines: string[];
  companyName: string;
  sessionToken: string;
};

// PDF ou planilha com a logomarca da clínica, com tudo o que bate com os filtros (não só a página visível).
export async function exportSendLog({ format, query, filterLines, companyName, sessionToken, timeZone, daylightSaving }: ExportSendLogOptions) {
  const epoch = sessionEpoch();
  const isCurrent = () => epoch === sessionEpoch();
  const items = await fetchSendLogForExport(sessionToken, query, isCurrent);
  if (!items || !isCurrent()) return;
  const identity = await resolveReportIdentity({
    clinicName: companyName,
    title: 'Envios de e-mail e notificações',
    sessionToken,
    contextLines: [`${items.length.toLocaleString('pt-BR')} envio(s)`, ...filterLines],
  });
  if (!isCurrent()) return;
  const dates = { timeZone, daylightSaving };
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const fileName = `envios-${day}.${format}`;
  if (format === 'xlsx') {
    const blob = createReportXlsxBlob(buildSendLogExportRows(items, dates), SEND_LOG_EXPORT_HEADERS, { sheetName: 'Envios', identity });
    if (isCurrent()) downloadBlob(blob, fileName);
    return;
  }
  const document = await createSendLogPdf(items, identity, dates);
  if (isCurrent()) document.save(fileName);
}

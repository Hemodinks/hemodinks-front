import type { ExtratoMedico } from '../../services';
import { addPdfReportFooters, getPdfReportPageHooks, getPdfReportTableStyles, PDF_REPORT_BODY_START } from '../../shared/export/pdfReport';
import type { ReportIdentity } from '../../shared/export/reportIdentity';
import { formatCurrency, toDisplayDate } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { getStatementStatus, STATEMENT_NOTE } from './doctorStatement';
import { trackUsage } from '../usage/usageTracker';

const MONEY = { halign: 'right' } as const;

export async function createDoctorStatementPdf(data: ExtratoMedico, identity: ReportIdentity) {
  trackUsage('acao:extrato-medico');
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const document = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const drawnPages = new Set<number>();
  const common = {
    ...getPdfReportTableStyles(identity),
    // Mais de uma tabela por página: o cabeçalho do relatório (que pinta o fundo) só pode ser desenhado uma vez.
    willDrawPage: () => {
      const page = document.getCurrentPageInfo().pageNumber;
      if (drawnPages.has(page)) return;
      drawnPages.add(page);
      getPdfReportPageHooks(document, identity).willDrawPage();
    },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
  } as const;
  const nextY = () => (document as typeof document & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  const { resumo } = data;

  autoTable(document, {
    ...common,
    startY: PDF_REPORT_BODY_START,
    head: [['Cirurgias', 'Faturado', 'Pago', 'Glosado', 'A receber']],
    body: [[String(resumo.cirurgias), ...[resumo.faturado, resumo.pago, resumo.glosado, resumo.aReceber].map(formatCurrency)]],
    styles: { ...common.styles, fontSize: 10, fontStyle: 'bold', halign: 'center' },
  });
  autoTable(document, {
    ...common,
    startY: nextY(),
    theme: 'plain',
    body: [[STATEMENT_NOTE], ...(resumo.pagasSemValor ? [[`${pluralize(resumo.pagasSemValor, 'cirurgia marcada', 'cirurgias marcadas')} como paga sem valor registrado: não entra em pago nem em a receber.`]] : [])],
    alternateRowStyles: {},
    styles: { ...common.styles, fontSize: 8, cellPadding: 1.5, lineWidth: 0 },
  });
  autoTable(document, {
    ...common,
    startY: nextY(),
    head: [['Data', 'Paciente', 'Convênio', 'Procedimento', 'Faturado', 'Pago', 'Glosado', 'A receber', 'Situação']],
    body: data.cirurgias.length ? data.cirurgias.map((item) => [
      toDisplayDate(item.data), item.paciente, item.convenio, item.procedimento || '-',
      formatCurrency(item.faturado), item.pago == null ? '-' : formatCurrency(item.pago), formatCurrency(item.glosado), formatCurrency(item.aReceber),
      getStatementStatus(item),
    ]) : [[{ content: 'Nenhuma cirurgia neste mês.', colSpan: 9 }]],
    columnStyles: { 0: { cellWidth: 46 }, 4: MONEY, 5: MONEY, 6: MONEY, 7: MONEY },
    styles: { ...common.styles, fontSize: 7, cellPadding: 3 },
  });
  if (data.participacoesAuxiliar.length) autoTable(document, {
    ...common,
    startY: nextY(),
    head: [[{ content: 'Participações como auxiliar (sem valores, fora dos totais)', colSpan: 5 }], ['Data', 'Paciente', 'Convênio', 'Procedimento', 'Cirurgião']],
    body: data.participacoesAuxiliar.map((item) => [toDisplayDate(item.data), item.paciente, item.convenio, item.procedimento || '-', item.cirurgiao || '-']),
    columnStyles: { 0: { cellWidth: 46 } },
    styles: { ...common.styles, fontSize: 7, cellPadding: 3 },
  });
  addPdfReportFooters(document, identity);
  return document;
}

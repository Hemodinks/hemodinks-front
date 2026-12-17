import type { jsPDF } from 'jspdf';
import type { CartaRecursoGlosa } from '../../../services';
import { addPdfReportFooters, drawPdfReportHeader, drawPdfSectionTitle, PDF_REPORT_BODY_START, PDF_REPORT_MARGIN } from '../../../shared/export/pdfReport';
import type { ReportIdentity } from '../../../shared/export/reportIdentity';
import { formatCurrency, toDisplayDate } from '../../../shared/utils/formatters';
import { trackUsage } from '../../usage/usageTracker';

const LINE = 15;
const LABEL_WIDTH = 150;
const BOTTOM_SPACE = 48;

export const MAX_JUSTIFICATIVA_RECURSO = 2000; // mesmo limite da API

/** Linhas de identificação da carta; o que não foi informado fica de fora. */
export function getAppealLetterRows(letter: CartaRecursoGlosa): [string, string][] {
  const procedures = letter.procedimentos.map((item) => item.codigo ? `${item.codigo} - ${item.descricao}` : item.descricao).join('\n');
  const rows: [string, string | null | undefined][] = [
    ['Paciente', letter.paciente],
    ['Convênio', letter.convenio],
    ['Guia de autorização', letter.guiaAutorizacao],
    ['Guia de internação/SADT', letter.guiaInternacaoOuSadt],
    ['Data da cirurgia', letter.dataAtendimento && toDisplayDate(letter.dataAtendimento)],
    ['Hospital', letter.hospital],
    ['Cirurgião', letter.medico],
    [letter.procedimentos.length > 1 ? 'Procedimentos' : 'Procedimento', procedures],
    ['Data da glosa', letter.dataGlosa && toDisplayDate(letter.dataGlosa)],
    ['Motivo da glosa', letter.motivoGlosa],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]?.trim()));
}

export async function createAppealLetterPdf(letter: CartaRecursoGlosa, value: number, justification: string, identity: ReportIdentity): Promise<jsPDF> {
  trackUsage('acao:carta-recurso-glosa');
  const { jsPDF } = await import('jspdf');
  const document = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const width = document.internal.pageSize.getWidth() - PDF_REPORT_MARGIN * 2;
  const limit = document.internal.pageSize.getHeight() - BOTTOM_SPACE;
  let y = PDF_REPORT_BODY_START + 8;
  drawPdfReportHeader(document, identity);

  // Reserva espaço; sem lugar, continua na página seguinte com o mesmo cabeçalho.
  const reserve = (height: number) => {
    if (y + height <= limit) return;
    document.addPage();
    drawPdfReportHeader(document, identity);
    y = PDF_REPORT_BODY_START + 8;
  };
  const setText = (style: 'normal' | 'bold') => { document.setFont('helvetica', style); document.setFontSize(10.5); };
  const writeLines = (lines: string[], x = PDF_REPORT_MARGIN) => {
    for (const line of lines) {
      reserve(LINE);
      setText('normal');
      document.text(line, x, y);
      y += LINE;
    }
  };
  const split = (text: string, size = width) => { setText('normal'); return document.splitTextToSize(text, size) as string[]; };
  const section = (title: string) => {
    reserve(LINE * 4);
    y = drawPdfSectionTitle(document, identity, title, y + 8) + 8;
  };

  if (letter.clinicaCnpj?.trim()) writeLines([`CNPJ da clínica: ${letter.clinicaCnpj.trim()}`]);
  writeLines(split(`Ao convênio ${letter.convenio?.trim() || 'responsável'}`));
  y += 6;
  writeLines(split('Apresentamos recurso contra a glosa do atendimento identificado abaixo.'));

  section('Dados do atendimento');
  for (const [label, text] of getAppealLetterRows(letter)) {
    const lines = split(text, width - LABEL_WIDTH);
    reserve(LINE);
    setText('bold');
    document.text(`${label}:`, PDF_REPORT_MARGIN, y);
    writeLines(lines, PDF_REPORT_MARGIN + LABEL_WIDTH);
  }
  reserve(LINE);
  setText('bold');
  document.text('Valor glosado:', PDF_REPORT_MARGIN, y);
  document.text(formatCurrency(value), PDF_REPORT_MARGIN + LABEL_WIDTH, y);
  y += LINE;

  section('Justificativa');
  for (const paragraph of justification.trim().split(/\r?\n/)) writeLines(paragraph.trim() ? split(paragraph) : ['']);

  section('Pedido');
  writeLines(split(`Solicitamos a revisão da glosa e o pagamento de ${formatCurrency(value)}.`));

  reserve(110);
  y += 70;
  const center = PDF_REPORT_MARGIN + width / 2;
  document.setDrawColor(100, 116, 139);
  document.line(center - 130, y, center + 130, y);
  setText('normal');
  document.text('Assinatura e carimbo do responsável', center, y + 15, { align: 'center' });
  document.text(split(identity.clinicName)[0], center, y + 30, { align: 'center' });

  addPdfReportFooters(document, identity);
  return document;
}

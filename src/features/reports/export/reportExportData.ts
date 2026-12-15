import { getSurgeryTypeLabel, SURGERY_TYPE_OPTIONS } from '../../../shared/surgeryType';
import { getSurgeryStatus, getSurgeryStatusLabel } from '../../../shared/surgeryStatus';
import { summarizeBillingRecords } from '../../billing/billingAnalytics';
import { formatCurrency } from '../../../shared/utils/formatters';
import { describeAgreedDifference, getAgreedSituation } from '../../billing/agreedValue';
import type { ReportRecord } from '../reportTypes';

export type ReportColumn = {
  header: string;
  getValue: (record: ReportRecord) => string;
};

const numericValue = (amount: number, raw: string, hasNumeric: boolean) => (
  hasNumeric ? formatCurrency(amount) : raw || '-'
);

export const reportColumns: readonly ReportColumn[] = [
  { header: 'Cirurgias Consolidadas', getValue: (record) => record.surgeryDateLabel },
  { header: 'Data do pagamento', getValue: (record) => record.paymentDateLabel },
  { header: 'Paciente', getValue: (record) => record.patientName },
  { header: 'Cirurgião', getValue: (record) => record.doctorName },
  { header: 'Auxiliares', getValue: (record) => record.assistantNames.join(', ') || '-' },
  { header: 'Equipes', getValue: (record) => record.teamNames.join(', ') || '-' },
  { header: 'Grupos médicos', getValue: (record) => record.medicalGroupNames.join(', ') || '-' },
  { header: 'Hospital', getValue: (record) => record.hospitalName },
  { header: 'Convênio', getValue: (record) => record.convenioName },
  { header: 'Regime', getValue: (record) => record.regime === 'convenio' ? 'Convênio' : 'Particular' },
  { header: 'Procedimentos', getValue: (record) => record.procedureSummary || '-' },
  { header: 'Códigos', getValue: (record) => record.procedureCodes.join(', ') || '-' },
  { header: 'Fornecedor OPME', getValue: (record) => record.opmeSupplier },
  { header: 'Autorização', getValue: (record) => record.authorizationCode || '-' },
  { header: 'Faturado', getValue: (record) => numericValue(record.paymentAmount, record.paymentRaw, record.paymentHasNumericValue) },
  { header: 'Glosa', getValue: (record) => numericValue(record.glosaAmount, record.glosaRaw, record.glosaHasNumericValue) },
  { header: 'Líquido', getValue: (record) => formatCurrency(record.netAmount) },
  { header: 'Status', getValue: (record) => record.statusLabel },
  { header: 'Itens pendentes do checklist', getValue: (record) => String(record.pendingChecklistItems) },
  { header: 'Anexos', getValue: (record) => String(record.filesCount) },
  { header: 'Atendimento', getValue: (record) => String(record.id) },
  { header: 'Tipo de cirurgia', getValue: (record) => getSurgeryTypeLabel(record.paciente.tipoCirurgia) },
  { header: 'Status da cirurgia', getValue: (record) => getSurgeryStatusLabel(getSurgeryStatus(record.paciente)) },
];

// #541: só entram no arquivo de quem vê valores negociados.
const agreedValueColumns: readonly ReportColumn[] = [
  { header: 'Valor combinado', getValue: (record) => formatCurrency(record.agreed?.combinado) },
  { header: 'Pago x combinado', getValue: (record) => (record.agreed && describeAgreedDifference(record.agreed)) || '-' },
  { header: 'Situação do combinado', getValue: (record) => record.agreed ? getAgreedSituation(record.agreed.situacao).label : 'Cirurgia não consolidada' },
];

// No PDF os valores vão em tabela própria: três colunas a mais deixariam a principal ilegível no A4.
export const agreedValuePdfColumns: readonly ReportColumn[] = [
  { header: 'Data da cirurgia', getValue: (record) => record.surgeryDateLabel },
  { header: 'Paciente', getValue: (record) => record.patientName },
  { header: 'Convênio', getValue: (record) => record.convenioName },
  { header: 'Valor combinado', getValue: (record) => formatCurrency(record.agreed?.combinado) },
  { header: 'Pago', getValue: (record) => formatCurrency(record.agreed?.pago) },
  { header: 'Glosa', getValue: (record) => formatCurrency(record.agreed?.glosa) },
  ...agreedValueColumns.slice(1),
];

export const getReportColumns = (includeAgreedValues = false): readonly ReportColumn[] =>
  includeAgreedValues ? [...reportColumns, ...agreedValueColumns] : reportColumns;

export const reportPendingHeaders = ['Atendimento', 'Data da cirurgia', 'Situação do pagamento', 'Natureza', 'Item', 'Status', 'Descrição / valor', 'Motivo / orientação'] as const;

export function getReportPendingRows(records: ReportRecord[]) {
  return records.flatMap((record) => record.billingChecklist
    .filter((item) => item.status === 'warning' || item.status === 'missing')
    .map((item) => ({
      Atendimento: String(record.id),
      'Data da cirurgia': record.surgeryDateLabel,
      'Situação do pagamento': record.statusLabel,
      Natureza: 'Checklist documental/operacional',
      Item: item.label,
      Status: item.status === 'warning' ? 'Atenção' : 'Pendente',
      'Descrição / valor': item.value,
      'Motivo / orientação': item.hint || '-',
    })));
}

export function getReportExportRows(records: ReportRecord[], columns = reportColumns) {
  return records.map((record) => Object.fromEntries(
    columns.map((column) => [column.header, column.getValue(record)]),
  ));
}

export function getReportFileName(extension: 'pdf' | 'xlsx', companyName: string) {
  const company = companyName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'hemodinks';
  return `relatorios-${company}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}

export const reportSurgeryTypeHeaders = ['Tipo de cirurgia', 'Atendimentos', 'Faturado', 'Glosa', 'Líquido'];

export function getReportSurgeryTypeRows(records: ReportRecord[]) {
  return [...SURGERY_TYPE_OPTIONS.map((option) => option.value), undefined].flatMap((tipo) => {
    const selected = records.filter((record) => (record.paciente.tipoCirurgia ?? undefined) === tipo);
    if (!selected.length) return [];
    const summary = summarizeBillingRecords(selected);
    return [{
      'Tipo de cirurgia': getSurgeryTypeLabel(tipo),
      Atendimentos: String(summary.totalRecords),
      Faturado: formatCurrency(summary.totalGrossAmount),
      Glosa: formatCurrency(summary.totalGlosaAmount),
      Líquido: formatCurrency(summary.totalNetAmount),
    }];
  });
}

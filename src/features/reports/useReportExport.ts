import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { SURGERY_STATUS_OPTIONS } from '../../shared/surgeryStatus';
import { useRef, useState } from 'react';
import { useExportScope } from '../../shared/hooks/useExportScope';
import { getErrorMessage } from '../../shared/utils/formatters';
import type { AgreedValues } from '../billing/useAgreedValues';
import { describeAgreedDifference, getAgreedSituation, getCalculationModel, summarizeAgreedValues } from '../billing/agreedValue';
import { formatCurrency } from '../../shared/utils/formatters';
import type { ReportExportDetailLevel, ReportExportFormat, ReportRecord } from './reportTypes';
import type { ReportFilters } from './reportTypes';
import { exportReport } from './export/reportExporter';
import { exportIndividualBillingPdf } from './export/individualBillingPdfExporter';

function describeFilters(filters: ReportFilters) {
  const lines: string[] = [];
  if (filters.tipoCirurgia) lines.push(`Tipo de cirurgia: ${getSurgeryTypeLabel(filters.tipoCirurgia)}`);
  const status = SURGERY_STATUS_OPTIONS.find((option) => option.value === filters.statusCirurgia);
  if (status) lines.push(`Status da cirurgia: ${status.filterLabel}`);
  if (filters.requestStartDate || filters.requestEndDate) {
    lines.push(`Período da solicitação: ${filters.requestStartDate || 'início'} a ${filters.requestEndDate || 'hoje'}`);
  }
  if (filters.startDate || filters.endDate) {
    lines.push(`Cirurgias Consolidadas: ${filters.startDate || 'início'} a ${filters.endDate || 'hoje'}`);
  }
  if (filters.paymentStartDate || filters.paymentEndDate) {
    lines.push(`Período do pagamento: ${filters.paymentStartDate || 'início'} a ${filters.paymentEndDate || 'hoje'}`);
  }
  const selections = [filters.doctors, filters.teams, filters.medicalGroups, filters.hospitals, filters.convenios, filters.procedures, filters.opmeSuppliers].flat();
  if (selections.length) lines.push(`Filtros: ${selections.join(', ')}`);
  const statusLabels: Record<ReportFilters['status'], string> = { all: 'Todos', paid: 'Pagos', pending: 'Pendentes', glosa: 'Com glosa', missing: 'Sem valor informado' };
  const regimeLabels: Record<ReportFilters['regime'], string> = { all: 'Todos', convenio: 'Convênio', particular: 'Particular' };
  if (filters.status !== 'all') lines.push(`Status: ${statusLabels[filters.status]}`);
  if (filters.regime !== 'all') lines.push(`Regime: ${regimeLabels[filters.regime]}`);
  if (filters.onlyPendingItems) lines.push('Somente atendimentos com checklist incompleto');
  if (filters.situacaoCombinado) lines.push(`Pago x combinado: ${getAgreedSituation(filters.situacaoCombinado).label}`);
  return lines.length ? lines : ['Todos os registros'];
}

// #541: todo arquivo diz com qual modelo o combinado foi calculado.
export function describeAgreedValues(records: ReportRecord[], values?: Pick<AgreedValues, 'allowed' | 'report'>) {
  if (!values?.allowed) return [];
  if (!values.report) return ['Pago x combinado: não calculado nesta exportação'];
  const summary = summarizeAgreedValues(records.flatMap((record) => record.agreed ?? []));
  return [
    `Modelo de cálculo do combinado: ${getCalculationModel(values.report.modelo).label}${values.report.modelo === values.report.modeloPadrao ? ' (padrão da clínica)' : ' (escolhido nesta consulta)'}`,
    `Cirurgias comparadas: ${summary.comparadas} • Combinado: ${formatCurrency(summary.combinado)} • Pago: ${formatCurrency(summary.pago)} • A menos por glosa: ${formatCurrency(summary.explicadoPorGlosa)} • A menos sem explicação: ${formatCurrency(summary.semExplicacao)}`,
  ];
}

export function describeAgreedRecord(record: ReportRecord, values?: Pick<AgreedValues, 'allowed' | 'report'>) {
  if (!values?.allowed || !values.report || !record.agreed) return [];
  const { agreed } = record;
  return [
    `Modelo de cálculo do combinado: ${getCalculationModel(values.report.modelo).label}`,
    `Situação: ${getAgreedSituation(agreed.situacao).label}${agreed.diferenca ? ` • ${describeAgreedDifference(agreed)}` : ''}`,
    ...agreed.procedimentos.map((item) => `${item.codigo ? `${item.codigo} - ` : ''}${item.procedimento}: ${item.valor == null || item.preco == null ? 'sem preço cadastrado' : `${formatCurrency(item.preco)} × ${item.percentual?.toLocaleString('pt-BR')}% = ${formatCurrency(item.valor)}`}`),
    `Combinado: ${formatCurrency(agreed.combinado)} • Pago: ${formatCurrency(agreed.pago)} • Glosa registrada: ${formatCurrency(agreed.glosa)}`,
  ];
}

export function useReportExport(records: ReportRecord[], companyName: string, sessionToken: string, filters: ReportFilters, blocked = false, agreedValues?: Pick<AgreedValues, 'allowed' | 'report'>) {
  const [exportLoading, setExportLoading] = useState(false);
  const [individualExportLoadingId, setIndividualExportLoadingId] = useState<number | null>(null);
  const [exportError, setExportError] = useState('');
  const [exportDetailLevel, setExportDetailLevel] = useState<ReportExportDetailLevel>('complete');
  const scope = useExportScope([records, sessionToken, filters, companyName, exportDetailLevel, blocked]);
  const inFlight = useRef(false);

  const handleExport = async (format: ReportExportFormat) => {
    if (inFlight.current || blocked) return;
    if (!records.length) {
      setExportError('Não há registros no filtro atual para exportar.');
      return;
    }
    inFlight.current = true;
    setExportLoading(true);
    setExportError('');
    const shouldContinue = scope.capture();
    try {
      await exportReport({ format, detailLevel: exportDetailLevel, records, companyName, sessionToken, contextLines: [...describeAgreedValues(records, agreedValues), ...describeFilters(filters)],
        includeAgreedValues: Boolean(agreedValues?.allowed && agreedValues.report), shouldContinue });
    } catch (error) {
      if (shouldContinue()) setExportError(getErrorMessage(error));
    } finally {
      inFlight.current = false;
      if (scope.isMounted()) setExportLoading(false);
    }
  };

  const handleIndividualExport = async (record: ReportRecord) => {
    if (inFlight.current || blocked || !records.includes(record)) return;
    inFlight.current = true;
    setIndividualExportLoadingId(record.id);
    setExportError('');
    const shouldContinue = scope.capture();
    try {
      await exportIndividualBillingPdf(record, companyName, sessionToken, shouldContinue, describeAgreedRecord(record, agreedValues));
    } catch (error) {
      if (shouldContinue()) setExportError(getErrorMessage(error));
    } finally {
      inFlight.current = false;
      if (scope.isMounted()) setIndividualExportLoadingId(null);
    }
  };

  return { exportDetailLevel, setExportDetailLevel, exportLoading, individualExportLoadingId, exportError, handleExport, handleIndividualExport };
}

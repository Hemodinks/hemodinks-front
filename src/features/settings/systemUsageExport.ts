import type { PlatformUsageItem, PlatformUsageSummary } from '../../services';
import { sessionEpoch } from '../../services/sessionEpoch';
import { downloadBlob } from '../../shared/utils/downloadFile';
import { resolveReportIdentity } from '../../shared/export/reportIdentity';
import { createReportXlsxBlob, type ReportExportRow } from '../../shared/export/xlsxReport';
import { trackUsage } from '../usage/usageTracker';
import { clinicBreakdown, formatDay, shareLabel, toIsoDate, usageDelta } from './systemUsageModel';

const TYPE_LABEL = { tela: 'Tela', acao: 'Ação' } as const;

export const USAGE_EXPORT_HEADERS = [
  'Tela ou funcionalidade', 'Tipo', 'Acessos no período', 'Participação', 'Período anterior', 'Variação',
  'Data do último uso', 'Dias sem uso', 'Clínicas que usaram',
] as const;

export const USAGE_CLINIC_HEADERS = ['Clínica', 'Tela ou funcionalidade', 'Tipo', 'Acessos no período'] as const;

export function buildUsageExportRows(items: PlatformUsageItem[], data: PlatformUsageSummary): ReportExportRow[] {
  return items.map((item) => ({
    'Tela ou funcionalidade': item.nome,
    Tipo: TYPE_LABEL[item.tipo],
    'Acessos no período': item.total,
    Participação: shareLabel(item.total, data.total),
    'Período anterior': data.inicioAnterior ? item.totalAnterior : 'Sem dados',
    Variação: data.inicioAnterior ? usageDelta(item.total, item.totalAnterior).label : 'Sem dados',
    'Data do último uso': item.ultimoUso ? formatDay(item.ultimoUso) : 'Sem registro',
    'Dias sem uso': item.diasSemUso ?? 'Sem registro',
    'Clínicas que usaram': item.porClinica.length,
  }));
}

export function buildUsageClinicRows(items: PlatformUsageItem[], data: PlatformUsageSummary): ReportExportRow[] {
  return items.flatMap((item) => clinicBreakdown(item, data.clinicas).map((clinic) => ({
    Clínica: clinic.nome,
    'Tela ou funcionalidade': item.nome,
    Tipo: TYPE_LABEL[item.tipo],
    'Acessos no período': clinic.total,
  })));
}

type ExportSystemUsageOptions = {
  data: PlatformUsageSummary;
  items: PlatformUsageItem[];
  companyName: string;
  sessionToken: string;
  filterLines: string[];
};

// Planilha com a logomarca da clínica (como os demais relatórios). Exporta as linhas visíveis, com os filtros da tela.
export async function exportSystemUsage({ data, items, companyName, sessionToken, filterLines }: ExportSystemUsageOptions) {
  trackUsage('acao:exportar-uso-sistema');
  const epoch = sessionEpoch();
  const clinicName = data.clinicaId == null ? 'Todas as clínicas' : data.clinicas.find((clinic) => clinic.id === data.clinicaId)?.nome ?? `Clínica ${data.clinicaId}`;
  const identity = await resolveReportIdentity({
    clinicName: companyName,
    title: 'Uso do sistema',
    sessionToken,
    contextLines: [
      `Período: ${formatDay(data.inicio)} a ${formatDay(data.fim)}`,
      data.inicioAnterior && data.fimAnterior ? `Comparado com: ${formatDay(data.inicioAnterior)} a ${formatDay(data.fimAnterior)}` : 'Comparação: sem dados do período anterior',
      `Clínica: ${clinicName}`,
      ...filterLines,
      `${items.length} item(ns) · ${data.total.toLocaleString('pt-BR')} acesso(s) no período`,
    ],
  });
  if (epoch !== sessionEpoch()) return;
  const blob = createReportXlsxBlob(buildUsageExportRows(items, data), USAGE_EXPORT_HEADERS, {
    sheetName: 'Uso do sistema',
    identity,
    additionalSheets: data.clinicaId == null
      ? [{ sheetName: 'Por clínica', rows: buildUsageClinicRows(items, data), headers: USAGE_CLINIC_HEADERS, emptyMessage: 'Nenhum uso no período.' }]
      : [],
  });
  if (epoch === sessionEpoch()) downloadBlob(blob, `uso-do-sistema-${toIsoDate(new Date())}.xlsx`);
}

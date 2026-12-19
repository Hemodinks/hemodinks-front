import type { MultiSelectOption } from '../../shared/components/ui';
import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { getSurgeryStatusLabel } from '../../shared/surgeryStatus';
import { toDisplayDate } from '../../shared/utils/formatters';
import { BILLING_REGIME_FILTER_OPTIONS, BILLING_STATUS_FILTER_OPTIONS } from '../billing/billingPageUtils';
import { getAgreedValueChips } from '../billing/agreedValue';
import type { ReportFilters } from './reportTypes';

export type ReportOptionKey = 'doctors' | 'teams' | 'medicalGroups' | 'hospitals' | 'convenios' | 'procedures' | 'opmeSuppliers';
export type ReportOptions = Record<ReportOptionKey, MultiSelectOption[]>;
export type ReportActiveFilter = { key: string; label: string; remove: (current: ReportFilters) => ReportFilters };

const LIST_LABELS: Record<ReportOptionKey, string> = {
  doctors: 'Médico', teams: 'Equipe', medicalGroups: 'Grupo médico', hospitals: 'Hospital',
  convenios: 'Convênio', procedures: 'Procedimento', opmeSuppliers: 'Fornecedor OPME',
};

const DATE_LABELS: Array<[keyof ReportFilters, string]> = [
  ['requestStartDate', 'Solicitação a partir de'], ['requestEndDate', 'Solicitação até'],
  ['startDate', 'Consolidadas a partir de'], ['endDate', 'Consolidadas até'],
  ['paymentStartDate', 'Pagamento a partir de'], ['paymentEndDate', 'Pagamento até'],
];

// Etiquetas dos filtros aplicados nos relatórios: uma por valor nas listas de seleção múltipla.
export function getReportActiveFilters(filters: ReportFilters, options: ReportOptions): ReportActiveFilter[] {
  const active: ReportActiveFilter[] = [];
  for (const [field, prefix] of DATE_LABELS) {
    const value = filters[field];
    if (typeof value === 'string' && value) {
      active.push({ key: field, label: `${prefix} ${toDisplayDate(value) || value}`, remove: (current) => ({ ...current, [field]: '' }) });
    }
  }
  for (const field of Object.keys(LIST_LABELS) as ReportOptionKey[]) {
    for (const value of filters[field]) {
      const label = options[field].find((option) => option.value === value)?.label ?? value;
      active.push({ key: `${field}-${value}`, label: `${LIST_LABELS[field]}: ${label}`,
        remove: (current) => ({ ...current, [field]: current[field].filter((item) => item !== value) }) });
    }
  }
  if (filters.tipoCirurgia) active.push({ key: 'tipo', label: `Tipo: ${getSurgeryTypeLabel(filters.tipoCirurgia)}`, remove: (current) => ({ ...current, tipoCirurgia: '' }) });
  if (filters.statusCirurgia) active.push({ key: 'statusCirurgia', label: `Cirurgia: ${getSurgeryStatusLabel(filters.statusCirurgia)}`, remove: (current) => ({ ...current, statusCirurgia: '' }) });
  if (filters.status !== 'all') {
    const label = BILLING_STATUS_FILTER_OPTIONS.find((option) => option.value === filters.status)?.label ?? filters.status;
    active.push({ key: 'status', label: `Status: ${label}`, remove: (current) => ({ ...current, status: 'all' }) });
  }
  if (filters.regime !== 'all') {
    const label = BILLING_REGIME_FILTER_OPTIONS.find((option) => option.value === filters.regime)?.label ?? filters.regime;
    active.push({ key: 'regime', label: `Regime: ${label}`, remove: (current) => ({ ...current, regime: 'all' }) });
  }
  for (const chip of getAgreedValueChips(filters)) active.push({ ...chip, remove: (current) => ({ ...current, [chip.key]: '' }) });
  if (filters.onlyPendingItems) active.push({ key: 'onlyPendingItems', label: 'Só checklist incompleto', remove: (current) => ({ ...current, onlyPendingItems: false }) });
  return active;
}

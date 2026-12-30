import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { getSurgeryStatusLabel } from '../../shared/surgeryStatus';
import { toDisplayDate } from '../../shared/utils/formatters';
import { BILLING_REGIME_FILTER_OPTIONS, BILLING_STATUS_FILTER_OPTIONS } from './billingPageUtils';
import { getAgreedValueChips } from './agreedValue';
import type { BillingFilters } from './billingTypes';

export type BillingActiveFilter = { key: string; label: string; remove: (current: BillingFilters) => BillingFilters };

export function formatCompetencia(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})$/);
  return match ? `${match[2]}/${match[1]}` : value;
}

// Etiquetas dos filtros aplicados no faturamento. O cirurgião fixo do perfil médico não vira etiqueta (não pode sair).
export function getBillingActiveFilters(filters: BillingFilters, { lockedDoctor }: { lockedDoctor: boolean }): BillingActiveFilter[] {
  const active: BillingActiveFilter[] = [];
  const text = (key: 'search' | 'medico' | 'convenio' | 'hospital' | 'procedimento', prefix: string) => {
    const value = filters[key].trim();
    if (value) active.push({ key, label: `${prefix}: ${value}`, remove: (current) => ({ ...current, [key]: '' }) });
  };
  text('search', 'Busca');
  if (!lockedDoctor) text('medico', 'Cirurgião');
  text('convenio', 'Convênio');
  text('hospital', 'Hospital');
  text('procedimento', 'Procedimento');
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
  if (filters.competenciaInicio) active.push({ key: 'competenciaInicio', label: `Competência a partir de ${formatCompetencia(filters.competenciaInicio)}`, remove: (current) => ({ ...current, competenciaInicio: '' }) });
  if (filters.competenciaFinal) active.push({ key: 'competenciaFinal', label: `Competência até ${formatCompetencia(filters.competenciaFinal)}`, remove: (current) => ({ ...current, competenciaFinal: '' }) });
  if (filters.paymentStartDate) active.push({ key: 'paymentStartDate', label: `Pagamento a partir de ${toDisplayDate(filters.paymentStartDate) || filters.paymentStartDate}`, remove: (current) => ({ ...current, paymentStartDate: '' }) });
  if (filters.paymentEndDate) active.push({ key: 'paymentEndDate', label: `Pagamento até ${toDisplayDate(filters.paymentEndDate) || filters.paymentEndDate}`, remove: (current) => ({ ...current, paymentEndDate: '' }) });
  if (filters.onlyPendingItems) active.push({ key: 'onlyPendingItems', label: 'Só checklist incompleto', remove: (current) => ({ ...current, onlyPendingItems: false }) });
  return active;
}

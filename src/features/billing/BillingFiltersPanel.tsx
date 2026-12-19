import { SurgeryStatusFilter } from '../../shared/components/SurgeryStatusFilter';
import { SurgeryTypeFilter } from '../../shared/components/SurgeryTypeField';
import { type Dispatch, type FormEvent, type SetStateAction, useId, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  Button,
  CheckboxField,
  ComboboxField,
  DataPanel,
  IconButton,
  SearchField,
  SelectField,
} from '../../shared/components/ui';
import { formatPersonName } from '../../shared/utils/formatters';
import { DateInput } from '../../shared/components/DateInput';
import { ActiveFilterChips, FiltersToggle, type ActiveFilterChip } from '../../shared/components/ActiveFilterChips';
import { pluralize } from '../../shared/utils/pluralize';
import { AgreedValueFilterFields } from './AgreedValueParts';
import { BillingMonthField } from './BillingPageComponents';
import {
  BILLING_REGIME_FILTER_OPTIONS,
  BILLING_STATUS_FILTER_OPTIONS,
} from './billingPageUtils';
import type { BillingFilters } from './billingTypes';
import { MAX_PROCEDURE_LENGTH } from '../../shared/utils/formatterConstants';

type BillingFiltersPanelProps = {
  filters: BillingFilters;
  setFilters: Dispatch<SetStateAction<BillingFilters>>;
  resultCount: number;
  doctorOptions: string[];
  convenioOptions: string[];
  hospitalOptions: string[];
  procedureOptions: string[];
  medicalUserName: string;
  medicalUsersCount: number;
  conveniosCount: number;
  isMedical: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  onApply: () => void;
  onClear: () => void;
  onStartMonthChange: (value: string) => void;
  onEndMonthChange: (value: string) => void;
  /** Filtros aplicados (etiquetas removíveis). */
  appliedChips: ActiveFilterChip[];
  hasPendingChanges: boolean;
  /** #541: filtros de pago x combinado; a Equipe não vê valores negociados. */
  showAgreedValues?: boolean;
};

export function BillingFiltersPanel({
  filters,
  setFilters,
  resultCount,
  doctorOptions,
  convenioOptions,
  hospitalOptions,
  procedureOptions,
  medicalUserName,
  medicalUsersCount,
  conveniosCount,
  isMedical,
  isFetching,
  onRefresh,
  onApply,
  onClear,
  onStartMonthChange,
  onEndMonthChange,
  appliedChips,
  hasPendingChanges,
  showAgreedValues = false,
}: BillingFiltersPanelProps) {
  // Painel começa fechado; os filtros aplicados ficam visíveis como etiquetas. A busca aplica com Enter.
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const submitSearch = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onApply(); };
  return (
    <DataPanel className="billing-filter-panel" data-tour="billing-filters">
      <div className="billing-filters-header">
        <span className="eyebrow">Consulta de faturamento</span>
        <h2>{pluralize(resultCount, 'cirurgia encontrada', 'cirurgias encontradas')}</h2>
      </div>
      <form className="billing-toolbar" role="search" aria-label="Buscar no faturamento" onSubmit={submitSearch}>
        <div data-tour="billing-search"><SearchField
          label="Buscar cirurgia faturada"
          value={filters.search}
          onValueChange={(search) => setFilters((current) => ({ ...current, search }))}
          placeholder="Paciente, procedimento, código ou hospital"
        /></div>
        <FiltersToggle label="Filtros do faturamento" expanded={open} controls={panelId} activeCount={appliedChips.length} onToggle={() => setOpen((current) => !current)} />
        <IconButton label="Atualizar faturamento médico" title="Atualizar faturamento" onClick={onRefresh} disabled={isFetching}>
          <RefreshCw size={18} />
        </IconButton>
      </form>
      <ActiveFilterChips chips={appliedChips} onClear={onClear} hasPendingChanges={hasPendingChanges} showClear={!open} />
      <div id={panelId} className="billing-filters-content" hidden={!open}>
          <div className="billing-filter-grid">
            <ComboboxField
              className="filter-field"
              label="Cirurgião"
              value={filters.medico}
              options={doctorOptions}
              onValueChange={(medico) => setFilters((current) => ({ ...current, medico }))}
              disabled={isMedical || !doctorOptions.length}
              placeholder={isMedical ? formatPersonName(medicalUserName) : medicalUsersCount ? 'Todos os cirurgiões' : 'Nenhum médico cadastrado'}
              noOptionsLabel="Nenhum cirurgião encontrado."
            />
            <ComboboxField className="filter-field" label="Convênio" value={filters.convenio} options={convenioOptions} onValueChange={(convenio) => setFilters((current) => ({ ...current, convenio }))} disabled={!conveniosCount && !filters.convenio} placeholder={conveniosCount ? 'Todos os convênios' : 'Nenhum convênio cadastrado'} noOptionsLabel="Nenhum convênio encontrado." />
            <ComboboxField className="filter-field" label="Hospital" value={filters.hospital} options={hospitalOptions} onValueChange={(hospital) => setFilters((current) => ({ ...current, hospital }))} placeholder="Todos os hospitais" noOptionsLabel="Nenhum hospital encontrado." />
            <ComboboxField className="filter-field" label="Procedimento" value={filters.procedimento} options={procedureOptions} maxLength={MAX_PROCEDURE_LENGTH} onValueChange={(procedimento) => setFilters((current) => ({ ...current, procedimento }))} placeholder="Principal ou associado" noOptionsLabel="Nenhum procedimento encontrado." />
            <SurgeryTypeFilter className="filter-field" value={filters.tipoCirurgia} onChange={(tipoCirurgia) => setFilters((current) => ({ ...current, tipoCirurgia }))} />
            <SurgeryStatusFilter className="filter-field" value={filters.statusCirurgia} onChange={(statusCirurgia) => setFilters((current) => ({ ...current, statusCirurgia }))} />
            <SelectField className="filter-field" label="Status" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as BillingFilters['status'] }))}>
              {BILLING_STATUS_FILTER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </SelectField>
            <SelectField className="filter-field" label="Regime" value={filters.regime} onChange={(event) => setFilters((current) => ({ ...current, regime: event.target.value as BillingFilters['regime'] }))}>
              {BILLING_REGIME_FILTER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </SelectField>
            {showAgreedValues && <AgreedValueFilterFields filters={filters} onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))} />}
            <BillingMonthField id="billing-period-start" label="Competência inicial" value={filters.competenciaInicio} onChange={onStartMonthChange} />
            <BillingMonthField id="billing-period-end" label="Competência final" value={filters.competenciaFinal} onChange={onEndMonthChange} defaultMonth="12" />
            <DateInput id="billing-payment-start-date" className="filter-field" label="Data inicial do pagamento" value={filters.paymentStartDate} max={filters.paymentEndDate || undefined} onChange={(paymentStartDate) => setFilters((current) => ({ ...current, paymentStartDate }))} />
            <DateInput id="billing-payment-end-date" className="filter-field" label="Data final do pagamento" value={filters.paymentEndDate} min={filters.paymentStartDate || undefined} onChange={(paymentEndDate) => setFilters((current) => ({ ...current, paymentEndDate }))} />
            <CheckboxField className="billing-checkbox" label="Mostrar apenas atendimentos com checklist incompleto" checked={filters.onlyPendingItems} onCheckedChange={(onlyPendingItems) => setFilters((current) => ({ ...current, onlyPendingItems }))} />
            <div className="billing-filter-actions">
              <Button className="billing-apply-filters" variant="primary" onClick={onApply} disabled={isFetching} data-tour="billing-apply"><Search size={16} />Consultar</Button>
              <Button className="billing-clear-filters" onClick={onClear}>Limpar filtros</Button>
            </div>
          </div>
      </div>
    </DataPanel>
  );
}

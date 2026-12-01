import { SurgeryStatusFilter } from '../../shared/components/SurgeryStatusFilter';
import { SurgeryTypeFilter } from '../../shared/components/SurgeryTypeField';
import { type Dispatch, type ReactNode, type SetStateAction, useId, useState } from 'react';
import { ChevronDown, Download, FileText, RefreshCw, Search } from 'lucide-react';
import { DateInput } from '../../shared/components/DateInput';
import { ActiveFilterChips, FiltersToggle, type ActiveFilterChip } from '../../shared/components/ActiveFilterChips';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import { Button, CheckboxField, DataPanel, IconButton, MultiSelectComboboxField, SelectField } from '../../shared/components/ui';
import { pluralize } from '../../shared/utils/pluralize';
import { BILLING_REGIME_FILTER_OPTIONS, BILLING_STATUS_FILTER_OPTIONS } from '../billing/billingPageUtils';
import type { ReportOptionKey, ReportOptions } from './reportActiveFilters';
import type { ReportExportDetailLevel, ReportExportFormat, ReportFilters } from './reportTypes';

type Props = {
  filters: ReportFilters;
  setFilters: Dispatch<SetStateAction<ReportFilters>>;
  options: ReportOptions;
  resultCount: number;
  isFetching: boolean;
  exportLoading: boolean;
  exportBlocked?: boolean;
  exportDetailLevel: ReportExportDetailLevel;
  onExportDetailLevelChange: (value: ReportExportDetailLevel) => void;
  onApply: () => void;
  onClear: () => void;
  onRefresh: () => void;
  onExport: (format: ReportExportFormat) => void;
  appliedChips: ActiveFilterChip[];
  hasPendingChanges: boolean;
};

const LIST_FIELDS: Record<'team' | 'places', Array<{ key: ReportOptionKey; label: string; all: string }>> = {
  team: [
    { key: 'doctors', label: 'Médicos', all: 'Todos os médicos' },
    { key: 'teams', label: 'Equipes', all: 'Todas as equipes' },
    { key: 'medicalGroups', label: 'Grupos médicos', all: 'Todos os grupos médicos' },
  ],
  places: [
    { key: 'hospitals', label: 'Hospitais', all: 'Todos os hospitais' },
    { key: 'convenios', label: 'Convênios', all: 'Todos os convênios' },
    { key: 'procedures', label: 'Procedimentos', all: 'Todos os procedimentos' },
    { key: 'opmeSuppliers', label: 'Fornecedores OPME', all: 'Todos os fornecedores' },
  ],
};

function FilterGroup({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return <fieldset className={className ? `reports-filter-group ${className}` : 'reports-filter-group'}><legend>{title}</legend><div className="reports-filter-group-fields">{children}</div></fieldset>;
}

// Barra: Filtros (painel recolhível, agrupado), Exportar (formato, PDF e planilha num painel) e Atualizar.
// A consulta continua manual ("Consultar"); filtros editados e ainda não aplicados são avisados junto às etiquetas.
export function ReportsFiltersPanel(props: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const set = (patch: Partial<ReportFilters>) => props.setFilters((current) => ({ ...current, ...patch }));
  const exportDisabled = props.exportLoading || props.isFetching || props.exportBlocked || !props.resultCount;
  const listField = (field: { key: ReportOptionKey; label: string; all: string }) => (
    <MultiSelectComboboxField
      key={field.key}
      className="filter-field"
      label={field.label}
      values={props.filters[field.key]}
      options={props.options[field.key]}
      onValuesChange={(values) => set({ [field.key]: values })}
      allOptionLabel={field.all}
      placeholder={field.all}
      noOptionsLabel={`Nenhuma opção de ${field.label.toLowerCase()} encontrada.`}
      {...(field.key === 'doctors' ? { 'data-tour': 'reports-combined-filters' } : {})}
    />
  );
  return (
    <DataPanel className="billing-filter-panel reports-filter-panel" data-tour="reports-filters">
      <div className="billing-filters-header">
        <span className="eyebrow">Consulta analítica</span>
        <h2>{pluralize(props.resultCount, 'cirurgia encontrada', 'cirurgias encontradas')}</h2>
      </div>
      <div className="reports-toolbar">
        <FiltersToggle label="Filtros dos relatórios" expanded={open} controls={panelId} activeCount={props.appliedChips.length} onToggle={() => setOpen((current) => !current)} />
        <span data-tour="reports-export" className="reports-export-anchor">
          <PopoverMenu label="Exportar" triggerClassName="ghost-button reports-export-trigger"
            trigger={<><Download size={17} aria-hidden="true" />Exportar<ChevronDown size={16} aria-hidden="true" /></>}
            panelLabel="Exportação do relatório" panelClassName="reports-export-panel">
            <div className="reports-export-actions">
              <SelectField label="Formato do relatório" value={props.exportDetailLevel} disabled={props.exportLoading} onChange={(event) => props.onExportDetailLevelChange(event.target.value as ReportExportDetailLevel)}>
                <option value="complete">Completo</option>
                <option value="synthetic">Sintético</option>
              </SelectField>
              <Button className="reports-export-button reports-export-pdf" onClick={() => props.onExport('pdf')} disabled={exportDisabled}><FileText size={17} />Exportar PDF</Button>
              <Button className="reports-export-button reports-export-xlsx" onClick={() => props.onExport('xlsx')} disabled={exportDisabled}><Download size={17} />Exportar Planilha</Button>
              <p className="reports-export-hint">A exportação usa os dados desta consulta. Para incluir alterações recentes, atualize os dados.</p>
            </div>
          </PopoverMenu>
        </span>
        <IconButton label="Atualizar dados dos relatórios" title="Atualizar" onClick={props.onRefresh} disabled={props.isFetching}><RefreshCw size={18} /></IconButton>
      </div>
      <ActiveFilterChips chips={props.appliedChips} onClear={props.onClear} hasPendingChanges={props.hasPendingChanges} showClear={!open} />
      <div id={panelId} className="billing-filters-content reports-filters-content" hidden={!open}>
        {/* Cada par inicial/final fica sempre lado a lado (antes os pares se partiam entre linhas). */}
        <FilterGroup title="Período" className="reports-period-group">
          <div className="reports-date-pair">
            <DateInput id="report-request-start-date" label="Data inicial da solicitação" value={props.filters.requestStartDate} onChange={(requestStartDate) => set({ requestStartDate })} />
            <DateInput id="report-request-end-date" label="Data final da solicitação" value={props.filters.requestEndDate} onChange={(requestEndDate) => set({ requestEndDate })} />
          </div>
          <div className="reports-date-pair reports-period-tour-target" data-tour="reports-period">
            <DateInput id="report-start-date" label="Cirurgias Consolidadas - inicial" value={props.filters.startDate} onChange={(startDate) => set({ startDate })} />
            <DateInput id="report-end-date" label="Cirurgias Consolidadas - final" value={props.filters.endDate} onChange={(endDate) => set({ endDate })} />
          </div>
          <div className="reports-date-pair">
            <DateInput id="report-payment-start-date" label="Data inicial do pagamento" value={props.filters.paymentStartDate} max={props.filters.paymentEndDate || undefined} onChange={(paymentStartDate) => set({ paymentStartDate })} />
            <DateInput id="report-payment-end-date" label="Data final do pagamento" value={props.filters.paymentEndDate} min={props.filters.paymentStartDate || undefined} onChange={(paymentEndDate) => set({ paymentEndDate })} />
          </div>
        </FilterGroup>
        <FilterGroup title="Equipe">{LIST_FIELDS.team.map(listField)}</FilterGroup>
        <FilterGroup title="Locais e pagadores">{LIST_FIELDS.places.map(listField)}</FilterGroup>
        <FilterGroup title="Situação">
          <SurgeryTypeFilter className="filter-field" value={props.filters.tipoCirurgia} onChange={(tipoCirurgia) => set({ tipoCirurgia })} />
          <SurgeryStatusFilter className="filter-field" value={props.filters.statusCirurgia} onChange={(statusCirurgia) => set({ statusCirurgia })} />
          <SelectField className="filter-field" label="Status" value={props.filters.status} onChange={(event) => set({ status: event.target.value as ReportFilters['status'] })}>
            {BILLING_STATUS_FILTER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </SelectField>
          <SelectField className="filter-field" label="Regime" value={props.filters.regime} onChange={(event) => set({ regime: event.target.value as ReportFilters['regime'] })}>
            {BILLING_REGIME_FILTER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </SelectField>
          <CheckboxField className="billing-checkbox reports-pending-filter" label="Mostrar apenas atendimentos com checklist incompleto"
            checked={props.filters.onlyPendingItems} onCheckedChange={(onlyPendingItems) => set({ onlyPendingItems })} />
        </FilterGroup>
        <div className="billing-filter-actions reports-query-actions">
          <Button className="billing-apply-filters" variant="primary" onClick={props.onApply} disabled={props.isFetching} data-tour="reports-apply"><Search size={16} />Consultar</Button>
          <Button className="billing-clear-filters" onClick={props.onClear}>Limpar filtros</Button>
        </div>
      </div>
    </DataPanel>
  );
}

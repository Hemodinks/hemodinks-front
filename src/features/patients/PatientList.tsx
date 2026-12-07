import { useId, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AlertMessage, DataPanel, ToastMessage } from '../../shared/components/ui';
import { PatientActiveFilters } from './PatientActiveFilters';
import { PatientFilters } from './PatientFilters';
import { PatientListToolbar } from './PatientListToolbar';
import { PatientMobileSort } from './PatientMobileSort';
import { PatientPagination } from './PatientPagination';
import { PatientSavedFilters } from './PatientSavedFilters';
import { PatientTable } from './PatientTable';
import { getActivePatientFilters } from './activePatientFilters';
import type { PatientListProps } from './patientListTypes';

export function PatientList(props: PatientListProps) {
  // O painel de filtros começa fechado; os filtros aplicados continuam visíveis como etiquetas.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersPanelId = useId();
  const activeFilters = getActivePatientFilters(props.pacienteFilters, props);
  return <DataPanel className="patient-list-panel" data-tour="patients-list">
    <PatientListToolbar {...props} filtersOpen={filtersOpen} filtersPanelId={filtersPanelId} activeFilterCount={activeFilters.length}
      onToggleFilters={() => setFiltersOpen((current) => !current)} />
    <PatientActiveFilters filters={activeFilters} onFiltersChange={props.onFiltersChange} onClearFilters={props.onClearFilters} />
    <PatientFilters {...props} expanded={filtersOpen} panelId={filtersPanelId} onClose={() => setFiltersOpen(false)}>
      {props.savedFiltersScope && <PatientSavedFilters key={props.savedFiltersScope} scope={props.savedFiltersScope} filters={props.pacienteFilters}
        onApply={(filters) => props.onFiltersChange(filters)} />}
    </PatientFilters>
    <PatientMobileSort sortBy={props.sortBy} sortDirection={props.sortDirection} onSortChange={props.onSortChange} />
    {props.pacienteSuccessMessage && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{props.pacienteSuccessMessage}</ToastMessage>}
    {props.pacientesError && <AlertMessage type="error">{props.pacientesError}</AlertMessage>}
    <PatientTable {...props} />
    <PatientPagination {...props} />
  </DataPanel>;
}

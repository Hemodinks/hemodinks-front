import { X } from 'lucide-react';
import type { PatientListProps } from './patientListTypes';
import type { ActivePatientFilter } from './activePatientFilters';

type Props = Pick<PatientListProps, 'onFiltersChange' | 'onClearFilters'> & { filters: ActivePatientFilter[] };

// Filtros aplicados ficam visíveis acima da tabela mesmo com o painel fechado; cada um sai com um clique.
export function PatientActiveFilters({ filters, onFiltersChange, onClearFilters }: Props) {
  if (!filters.length) return null;
  return (
    <div className="patient-active-filters" role="group" aria-label="Filtros aplicados">
      {filters.map((filter) => (
        <button key={filter.key} type="button" className="patient-filter-chip" aria-label={`Remover filtro ${filter.label}`}
          onClick={() => onFiltersChange(filter.remove)}>
          <span>{filter.label}</span><X size={14} aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="patient-clear-filters-link" onClick={onClearFilters}>Limpar filtros</button>
    </div>
  );
}

import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import './styles/active-filter-chips.css';

export type ActiveFilterChip = { key: string; label: string; onRemove: () => void };

type ActiveFilterChipsProps = {
  chips: ActiveFilterChip[];
  onClear: () => void;
  /** Filtros editados no painel que ainda não foram aplicados (telas com "Consultar"). */
  hasPendingChanges?: boolean;
  /** Esconde "Limpar filtros" aqui quando o painel aberto já tem o seu (evita dois botões iguais). */
  showClear?: boolean;
};

// Filtros aplicados como etiquetas removíveis, visíveis mesmo com o painel de filtros fechado.
export function ActiveFilterChips({ chips, onClear, hasPendingChanges = false, showClear = true }: ActiveFilterChipsProps) {
  if (!chips.length && !hasPendingChanges) return null;
  return (
    <div className="active-filter-chips">
      {chips.length > 0 && <div className="active-filter-chips-list" role="group" aria-label="Filtros aplicados">
        {chips.map((chip) => (
          <button key={chip.key} type="button" className="active-filter-chip" aria-label={`Remover filtro ${chip.label}`} onClick={chip.onRemove}>
            <span>{chip.label}</span><X size={14} aria-hidden="true" />
          </button>
        ))}
        {showClear && <button type="button" className="active-filter-clear" onClick={onClear}>Limpar filtros</button>}
      </div>}
      {hasPendingChanges && <p className="active-filter-pending" role="status">Há filtros alterados ainda não aplicados. Selecione “Consultar”.</p>}
    </div>
  );
}

type FiltersToggleProps = {
  /** Nome acessível base, ex.: "Filtros do faturamento"; a contagem é acrescentada. */
  label: string;
  expanded: boolean;
  controls: string;
  activeCount: number;
  onToggle: () => void;
};

export function FiltersToggle({ label, expanded, controls, activeCount, onToggle }: FiltersToggleProps) {
  return (
    <button type="button" className="ghost-button filters-toggle" aria-expanded={expanded} aria-controls={controls}
      aria-label={`${label}${activeCount > 0 ? ` (${activeCount} ativos)` : ''}`} onClick={onToggle}>
      <SlidersHorizontal size={17} aria-hidden="true" />Filtros
      {activeCount > 0 && <span className="filters-toggle-count" aria-hidden="true">{activeCount}</span>}
      <ChevronDown size={16} aria-hidden="true" className={`filters-toggle-chevron${expanded ? ' is-open' : ''}`} />
    </button>
  );
}

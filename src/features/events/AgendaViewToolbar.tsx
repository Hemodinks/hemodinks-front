import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Button, IconButton, SelectField, TextField } from '../../shared/components/ui';
import type { AgendaView } from './agendaViews';

type Props = {
  view: AgendaView; setView: (view: AgendaView) => void;
  search: string; setSearch: (value: string) => void;
  status: string; setStatus: (value: string) => void;
  responsibility: string; setResponsibility: (value: string) => void;
  periodTitle: string; periodShortTitle?: string; onPrevious: () => void; onNext: () => void; onToday: () => void;
};

// Uma linha: navegação do período (‹ título › Hoje) à esquerda e Mês/Semana/Lista à direita; filtros logo abaixo.
// Celular: barra fixa no topo e filtros recolhidos em "Filtros" (com quantos estão ativos).
export function AgendaViewToolbar({ view, setView, search, setSearch, status, setStatus, responsibility, setResponsibility,
  periodTitle, periodShortTitle, onPrevious, onNext, onToday }: Props) {
  const week = view === 'week';
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = [search.trim() !== '', status !== 'all', responsibility !== 'all'].filter(Boolean).length;
  // Altura da barra (fixa no topo no celular): os cabeçalhos de dia da semana/lista grudam logo abaixo dela.
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = toolbar.current; const host = element?.parentElement;
    if (!element || !host || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => host.style.setProperty('--agenda-toolbar-height', `${element.offsetHeight}px`));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const shortTitle = periodShortTitle && periodShortTitle !== periodTitle ? periodShortTitle : '';
  return <div className="agenda-view-toolbar" ref={toolbar}>
    <div className="agenda-view-navbar">
      <div className="agenda-monthbar" role="group" aria-label="Período da agenda">
        <IconButton label={week ? 'Semana anterior' : 'Mês anterior'} onClick={onPrevious}><ChevronLeft size={18} /></IconButton>
        <strong aria-live="polite">{shortTitle ? <><span className="agenda-period-long">{periodTitle}</span>
          <span className="agenda-period-short">{shortTitle}</span></> : periodTitle}</strong>
        <IconButton label={week ? 'Próxima semana' : 'Próximo mês'} onClick={onNext}><ChevronRight size={18} /></IconButton>
        <Button type="button" variant="ghost" className="agenda-today-button" onClick={onToday}>Hoje</Button>
      </div>
      <div role="group" aria-label="Visualização da agenda" className="agenda-view-options">
        {([['month', 'Mês'], ['week', 'Semana'], ['list', 'Lista']] as const).map(([value, label]) =>
          <Button key={value} type="button" variant="ghost" aria-pressed={view === value}
            className={view === value ? 'is-active' : ''} onClick={() => setView(value)}>{label}</Button>)}
      </div>
      <Button type="button" variant="ghost" className="agenda-filters-toggle" aria-expanded={filtersOpen} aria-controls="agenda-view-filters"
        aria-label={activeFilters ? `Filtros, ${activeFilters} ${activeFilters === 1 ? 'ativo' : 'ativos'}` : 'Filtros'}
        onClick={() => setFiltersOpen(open => !open)}>
        <SlidersHorizontal size={16} aria-hidden="true" /><span className="agenda-filters-label">Filtros</span>{activeFilters > 0 && <span className="agenda-filters-count" aria-hidden="true">{activeFilters}</span>}
      </Button>
    </div>
    <div id="agenda-view-filters" className={`agenda-view-filters${filtersOpen ? ' is-open' : ''}`}>
      <TextField label="Buscar evento" type="search" placeholder="Título ou descrição" maxLength={200}
        value={search} onValueChange={setSearch} />
      <SelectField label="Situação" value={status} onChange={event => setStatus(event.target.value)}>
        <option value="all">Todos os eventos</option><option value="active">Ativos</option><option value="completed">Concluídos</option>
      </SelectField>
      <SelectField label="Responsável" value={responsibility} onChange={event => setResponsibility(event.target.value)}>
        <option value="all">Todos os permitidos</option><option value="mine">Sob minha responsabilidade</option>
      </SelectField>
    </div>
  </div>;
}

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, IconButton, SelectField, TextField } from '../../shared/components/ui';
import type { AgendaView } from './agendaViews';

type Props = {
  view: AgendaView; setView: (view: AgendaView) => void;
  search: string; setSearch: (value: string) => void;
  status: string; setStatus: (value: string) => void;
  responsibility: string; setResponsibility: (value: string) => void;
  periodTitle: string; onPrevious: () => void; onNext: () => void; onToday: () => void;
};

// Uma linha: navegação do período (‹ título › Hoje) à esquerda e Mês/Semana/Lista à direita; filtros logo abaixo.
export function AgendaViewToolbar({ view, setView, search, setSearch, status, setStatus, responsibility, setResponsibility,
  periodTitle, onPrevious, onNext, onToday }: Props) {
  const week = view === 'week';
  return <div className="agenda-view-toolbar">
    <div className="agenda-view-navbar">
      <div className="agenda-monthbar" role="group" aria-label="Período da agenda">
        <IconButton label={week ? 'Semana anterior' : 'Mês anterior'} onClick={onPrevious}><ChevronLeft size={18} /></IconButton>
        <strong aria-live="polite">{periodTitle}</strong>
        <IconButton label={week ? 'Próxima semana' : 'Próximo mês'} onClick={onNext}><ChevronRight size={18} /></IconButton>
        <Button type="button" variant="ghost" className="agenda-today-button" onClick={onToday}>Hoje</Button>
      </div>
      <div role="group" aria-label="Visualização da agenda" className="agenda-view-options">
        {([['month', 'Mês'], ['week', 'Semana'], ['list', 'Lista']] as const).map(([value, label]) =>
          <Button key={value} type="button" variant="ghost" aria-pressed={view === value}
            className={view === value ? 'is-active' : ''} onClick={() => setView(value)}>{label}</Button>)}
      </div>
    </div>
    <div className="agenda-view-filters">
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

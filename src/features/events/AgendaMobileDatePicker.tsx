import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AgendaEvent } from '../../types';
import { IconButton, TextField } from '../../shared/components/ui';
import { pluralize } from '../../shared/utils/pluralize';
import { fromDateKey, toDateKey, weekdayLabels } from './agendaUtils';
import { isAgendaDateValid } from './agendaDateTime';
import { indexMonthEvents } from './agendaMonth';
import { weekDays } from './agendaViews';

type Props = { selectedDate: string; onSelectDate: (date: Date) => void; events?: AgendaEvent[]; todayKey?: string };
const fullDate = (date: Date) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
// Celular (a grade do mês some): dia a dia com ‹ data › e, abaixo, a semana do dia escolhido com um ponto nos dias com evento.
export function AgendaMobileDatePicker({ selectedDate, onSelectDate, events = [], todayKey }: Props) {
  const days = useMemo(() => weekDays(selectedDate), [selectedDate]);
  const byDay = useMemo(() => indexMonthEvents(days, events), [days, events]);
  const moveDay = (offset: number) => {
    const date = fromDateKey(selectedDate);
    date.setDate(date.getDate() + offset);
    onSelectDate(date);
  };
  return <div className="agenda-mobile-date" aria-label="Navegação diária" role="group">
    <IconButton label="Dia anterior" onClick={() => moveDay(-1)}><ChevronLeft size={18} /></IconButton>
    <TextField type="date" label="Data da agenda" value={selectedDate} required
      onValueChange={value => { if (isAgendaDateValid(value)) onSelectDate(fromDateKey(value)); }} />
    <IconButton label="Próximo dia" onClick={() => moveDay(1)}><ChevronRight size={18} /></IconButton>
    <div className="agenda-week-strip" role="group" aria-label="Dias da semana">
      {days.map(day => {
        const key = toDateKey(day); const count = byDay.get(key)?.length ?? 0;
        return <button key={key} type="button" className={`agenda-week-strip-day${count ? ' has-events' : ''}`}
          aria-pressed={key === selectedDate} aria-current={key === todayKey ? 'date' : undefined}
          aria-label={`${fullDate(day)}${count ? `, ${pluralize(count, 'evento', 'eventos')}` : ''}`} onClick={() => onSelectDate(day)}>
          <span aria-hidden="true">{weekdayLabels[day.getDay()].replace('Sab', 'Sáb')}</span>
          <strong aria-hidden="true">{day.getDate()}</strong>
          <i aria-hidden="true" />
        </button>;
      })}
    </div>
  </div>;
}

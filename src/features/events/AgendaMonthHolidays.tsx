import { PartyPopper } from 'lucide-react';
import type { PublicHoliday } from '../../types';
import { fromDateKey, getHolidayTitle } from './agendaUtils';

type Props = {
  visibleMonth: Date;
  holidayByDate: Map<string, PublicHoliday>;
  selectedDate: string;
  loading: boolean;
  onSelectDate: (date: Date) => void;
};

const monthName = (date: Date) => date.toLocaleDateString('pt-BR', { month: 'long' });
const dayLabel = (date: Date) => date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' }).replace('.', '');

// Feriados nacionais do mês exibido; clicar seleciona o dia na agenda.
export function AgendaMonthHolidays({ visibleMonth, holidayByDate, selectedDate, loading, onSelectDate }: Props) {
  const prefix = `${visibleMonth.getFullYear()}-${String(visibleMonth.getMonth() + 1).padStart(2, '0')}-`;
  const holidays = [...holidayByDate.entries()].filter(([key]) => key.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b));
  const title = `Feriados de ${monthName(visibleMonth)}`;

  return <section className="agenda-month-holidays" aria-label={title}>
    <h4><PartyPopper size={16} aria-hidden="true" />{title}</h4>
    {loading && !holidays.length ? <p className="agenda-month-holidays-empty">Carregando feriados…</p>
      : !holidays.length ? <p className="agenda-month-holidays-empty">Nenhum feriado nacional neste mês.</p>
      : <ul>
        {holidays.map(([key, holiday]) => <li key={key}>
          <button type="button" aria-current={key === selectedDate ? 'date' : undefined} onClick={() => onSelectDate(fromDateKey(key))}>
            <span className="agenda-month-holidays-day">{dayLabel(fromDateKey(key))}</span>
            <span className="agenda-month-holidays-name">{getHolidayTitle(holiday)}</span>
          </button>
        </li>)}
      </ul>}
  </section>;
}

import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, ChevronRight, Plus, Stethoscope } from 'lucide-react';
import { AgendaMonthGrid } from './AgendaMonthGrid';
import { AgendaEventCard } from './AgendaEventCard';
import { AgendaMobileDatePicker } from './AgendaMobileDatePicker';
import type { AgendaEvent, PublicHoliday } from '../../types';
import { Button } from '../../shared/components/ui';
import { fromDateKey, getHolidayTitle, selectedDayTitle } from './agendaUtils';

type AgendaCalendarSectionProps = {
  visibleMonth: Date;
  days: Date[];
  events: AgendaEvent[];
  selectedDate: string;
  selectedEvents: AgendaEvent[];
  selectedHoliday?: PublicHoliday;
  holidayByDate: Map<string, PublicHoliday>;
  todayKey: string;
  loading: boolean;
  holidayLoading: boolean;
  isAdmin: boolean;
  currentUserId: number;
  onSelectDate: (date: Date) => void;
  onOpenDraftForSelectedDate: () => void;
  onCreateOnDate: (date: Date) => void;
  onNotifyEmail?: (event: AgendaEvent) => void;
  onComplete: (agendaEvent: AgendaEvent) => void;
  onEdit: (agendaEvent: AgendaEvent) => void;
  onDelete: (agendaEvent: AgendaEvent) => void;
  surgeryCounts?: Map<string, number>;
  onOpenSurgeries?: (dateKey: string) => void;
};

// Grade do mês e, ao lado (desktop) ou abaixo (telas menores), a agenda do dia selecionado.
export function AgendaCalendarSection({
  visibleMonth, days, events, selectedDate, selectedEvents, selectedHoliday, holidayByDate, todayKey, loading, holidayLoading,
  isAdmin, currentUserId, onSelectDate, onOpenDraftForSelectedDate, onCreateOnDate, onNotifyEmail, onComplete, onEdit, onDelete,
  surgeryCounts, onOpenSurgeries,
}: AgendaCalendarSectionProps) {
  const selectedPanel = useRef<HTMLDivElement>(null);
  const [reveal, setReveal] = useState<{ id?: number } | null>(null);
  const selectedSurgeries = surgeryCounts?.get(selectedDate) ?? 0;
  useEffect(() => {
    if (!reveal || loading) return;
    const frame = requestAnimationFrame(() => {
      const target = reveal.id ? document.getElementById(`agenda-event-${reveal.id}`) : selectedPanel.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      setReveal(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [reveal, selectedDate, selectedEvents, loading]);
  return (
    <div className="agenda-month-layout">
      <div className="agenda-month-main">
        <AgendaMobileDatePicker selectedDate={selectedDate} onSelectDate={onSelectDate} />
        <AgendaMonthGrid days={days} visibleMonth={visibleMonth} events={events} selectedDate={selectedDate}
          todayKey={todayKey} holidayByDate={holidayByDate} loading={loading || holidayLoading}
          onSelectDate={onSelectDate} onCreateOnDate={onCreateOnDate} surgeryCounts={surgeryCounts} onOpenSurgeries={onOpenSurgeries}
          onReveal={(date, id) => { onSelectDate(date); setReveal({ id }); }} />
      </div>

      <div className="agenda-selected" ref={selectedPanel} tabIndex={-1} role="region" aria-label="Eventos da data selecionada">
        <div className="agenda-selected-header">
          <div className="agenda-selected-title">
            <h3>{selectedDayTitle(fromDateKey(selectedDate))}</h3>
            {selectedHoliday && <span className="agenda-holiday-tag">{getHolidayTitle(selectedHoliday)}</span>}
          </div>
          <Button type="button" variant="ghost" className="agenda-day-new-event" onClick={onOpenDraftForSelectedDate}>
            <Plus size={16} aria-hidden="true" />Novo evento
          </Button>
        </div>

        {/* Também no celular, onde a grade dá lugar à navegação diária. */}
        {selectedSurgeries > 0 && onOpenSurgeries && <button type="button" className="agenda-selected-surgeries" onClick={() => onOpenSurgeries(selectedDate)}>
          <span className="agenda-selected-surgeries-icon" aria-hidden="true"><Stethoscope size={18} /></span>
          <span className="agenda-selected-surgeries-text">
            <strong>{selectedSurgeries === 1 ? '1 cirurgia solicitada' : `${selectedSurgeries} cirurgias solicitadas`}</strong>
            <small>Ver pacientes do dia</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>}

        <div className="agenda-event-list">
          {loading ? (
            <p className="agenda-empty">Carregando eventos...</p>
          ) : selectedEvents.length ? (
            selectedEvents.map((agendaEvent) => <AgendaEventCard key={agendaEvent.id} agendaEvent={agendaEvent} isAdmin={isAdmin}
              currentUserId={currentUserId} onNotifyEmail={onNotifyEmail} onComplete={onComplete} onEdit={onEdit} onDelete={onDelete} />)
          ) : events.length ? (
            <p className="agenda-empty">Nenhum evento nesta data.</p>
          ) : (
            // Calendário vazio: em vez de só "nada nesta data", convida a criar o primeiro evento.
            <div className="agenda-empty agenda-empty-calendar">
              <CalendarPlus size={22} aria-hidden="true" />
              <p>Nenhum evento nesta data.</p>
              <span>Ainda não há eventos neste período. Crie o primeiro com "Novo evento".</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

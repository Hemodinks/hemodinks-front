import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, CalendarCheck2, Clock3, Stethoscope } from 'lucide-react';
import { getAgendaEvents, getSolicitacoesCirurgiaCalendario } from '../../services';
import type { AgendaEvent } from '../../types';
import { pluralize } from '../../shared/utils/pluralize';
import './dashboard-today.css';

type Props = {
  token: string;
  canAccessAgenda: boolean;
  canAccessPatients: boolean;
  onOpenAgenda: () => void;
  onOpenPatientsList: () => void;
  /** Para testes. */
  now?: Date;
};
type State = { loaded: boolean; events: AgendaEvent[] | null; surgeries: number | null; failed: boolean };

const MAX_EVENTS = 5;
const pad = (value: number) => String(value).padStart(2, '0');
export const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const time = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

// Eventos ainda abertos de hoje: dia todo primeiro, depois por horário.
export function todayEvents(events: AgendaEvent[]) {
  return events.filter(event => !event.isCompleted)
    .sort((a, b) => Number(Boolean(b.isAllDay)) - Number(Boolean(a.isAllDay)) || Date.parse(a.start) - Date.parse(b.start));
}

// "Hoje" no painel: o que está na agenda e quantas cirurgias foram solicitadas para hoje (#370).
// Cada parte só aparece para quem já tem acesso ao módulo; falha aqui não afeta o restante do painel.
export function DashboardToday({ token, canAccessAgenda, canAccessPatients, onOpenAgenda, onOpenPatientsList, now }: Props) {
  const [state, setState] = useState<State>({ loaded: false, events: null, surgeries: null, failed: false });
  const [today] = useState(() => now ?? new Date());

  useEffect(() => {
    let active = true;
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(start.getTime() + 86_400_000 - 1);
    const key = dateKey(start);
    Promise.allSettled([
      canAccessAgenda ? getAgendaEvents(token, start.toISOString(), end.toISOString()) : Promise.resolve(null),
      canAccessPatients ? getSolicitacoesCirurgiaCalendario(token, key, key) : Promise.resolve(null),
    ]).then(([events, surgeries]) => {
      if (!active) return;
      // Resposta fora do formato esperado conta como indisponível (nunca derruba o painel).
      const eventList = events.status === 'fulfilled' && Array.isArray(events.value) ? todayEvents(events.value) : null;
      const surgeryTotal = surgeries.status === 'fulfilled' && Array.isArray(surgeries.value)
        ? surgeries.value.filter(day => String(day.data).slice(0, 10) === key).reduce((sum, day) => sum + day.total, 0) : null;
      setState({ loaded: true, events: eventList, surgeries: surgeryTotal, failed: eventList === null && surgeryTotal === null });
    });
    return () => { active = false; };
  }, [token, canAccessAgenda, canAccessPatients, today]);

  if (!canAccessAgenda && !canAccessPatients) return null;
  const loading = !state.loaded;
  const events = state.events ?? [];
  const visible = events.slice(0, MAX_EVENTS);
  // Dia vazio em tudo o que foi consultado: uma linha só, em vez de um "nada" por módulo.
  // Consulta que falhou não conta como "nada": nesse caso fica a lista por módulo.
  const noSurgeries = !canAccessPatients || state.surgeries === 0;
  const noEvents = !canAccessAgenda || (state.events !== null && state.events.length === 0);
  const nothingToday = noSurgeries && noEvents;
  const emptyText = canAccessPatients && canAccessAgenda ? 'Nada para hoje: nenhuma cirurgia solicitada nem evento em aberto.'
    : canAccessPatients ? 'Nenhuma cirurgia solicitada para hoje.' : 'Nenhum evento em aberto na agenda hoje.';

  return <section className="dashboard-section dashboard-today" aria-labelledby="dashboard-today-title" aria-busy={loading}>
    <h3 id="dashboard-today-title"><CalendarCheck2 size={21} aria-hidden="true" />Hoje</h3>
    <div className="dashboard-today-body">
      {loading ? <p className="dashboard-today-state" role="status">Carregando o dia…</p>
        : state.failed ? <p className="dashboard-today-state">Não foi possível consultar o dia agora.</p>
        : nothingToday ? <div className="dashboard-today-empty">
          <p className="dashboard-today-state"><Clock3 size={18} aria-hidden="true" />{emptyText}</p>
          <div className="dashboard-today-links">
            {canAccessPatients && <button type="button" onClick={onOpenPatientsList}>
              <Stethoscope size={17} aria-hidden="true" /><span>Pacientes</span><ArrowRight size={15} aria-hidden="true" />
            </button>}
            {canAccessAgenda && <button type="button" onClick={onOpenAgenda}>
              <CalendarDays size={17} aria-hidden="true" /><span>Agenda</span><ArrowRight size={15} aria-hidden="true" />
            </button>}
          </div>
        </div>
        : <>
          {canAccessPatients && state.surgeries !== null && <button type="button" className="dashboard-today-surgeries" onClick={onOpenPatientsList}>
            <Stethoscope size={20} aria-hidden="true" />
            <span>{state.surgeries ? `${pluralize(state.surgeries, 'cirurgia solicitada', 'cirurgias solicitadas')} para hoje` : 'Nenhuma cirurgia solicitada para hoje'}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>}
          {canAccessAgenda && state.events !== null && (visible.length ? <ul className="dashboard-today-events" aria-label="Eventos de hoje">
            {visible.map(event => <li key={event.id}>
              <button type="button" onClick={onOpenAgenda}>
                <span className="dashboard-today-time">{event.isAllDay ? 'Dia todo' : time(event.start)}</span>
                <span className="dashboard-today-title">{event.title}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </li>)}
            {events.length > MAX_EVENTS && <li><button type="button" className="dashboard-today-more" onClick={onOpenAgenda}>
              <CalendarDays size={16} aria-hidden="true" /><span>Ver mais {events.length - MAX_EVENTS} na agenda</span>
            </button></li>}
          </ul> : <p className="dashboard-today-state"><Clock3 size={18} aria-hidden="true" />Nenhum evento em aberto na agenda hoje.</p>)}
        </>}
    </div>
  </section>;
}

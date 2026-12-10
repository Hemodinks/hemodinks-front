import type { AgendaEvent } from '../../types';
import { fromDateKey, monthGrid, monthTitle, toDateKey, eventStartDate, eventEndDate } from './agendaUtils';

export type AgendaView = 'month' | 'week' | 'list';
const shortDay = (date: Date) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(date).replace('.', '');
// Título da barra de navegação: "Dezembro de 2026" (mês e lista) ou "30 nov – 6 dez de 2026" (semana).
export function agendaPeriodTitle(view: AgendaView, month: Date, selectedDate: string) {
  if (view !== 'week') return monthTitle(month);
  const days = weekDays(selectedDate);
  return `${shortDay(days[0])} – ${shortDay(days[6])} de ${days[6].getFullYear()}`;
}
// Versão curta para o celular: "Dez 2026" e, na semana, "7–13 dez" ou "30 nov – 6 dez" (ano só quando não é o atual).
export function agendaPeriodShortTitle(view: AgendaView, month: Date, selectedDate: string) {
  const month3 = (date: Date) => new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '');
  if (view !== 'week') { const name = month3(month); return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.getFullYear()}`; }
  const [first, last] = [weekDays(selectedDate)[0], weekDays(selectedDate)[6]];
  const year = last.getFullYear() === new Date().getFullYear() ? '' : ` ${last.getFullYear()}`;
  return first.getMonth() === last.getMonth()
    ? `${first.getDate()}–${last.getDate()} ${month3(last)}${year}`
    : `${first.getDate()} ${month3(first)} – ${last.getDate()} ${month3(last)}${year}`;
}
export function weekDays(dateKey: string) {
  const first = fromDateKey(dateKey);
  first.setDate(first.getDate() - (first.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(first); day.setDate(first.getDate() + index); return day;
  });
}
// No mês, a consulta cobre sempre 6 semanas a partir do início da grade, mesmo quando a grade mostra só 4 ou 5:
// assim ir para a semana seguinte dentro desse intervalo não gera nova consulta (como antes da grade enxuta).
function monthQueryDays(month: Date) {
  const start = monthGrid(month)[0];
  return [start, new Date(start.getFullYear(), start.getMonth(), start.getDate() + 41)];
}
export function agendaRange(view: AgendaView, month: Date, selectedDate: string) {
  const days = view === 'week' ? weekDays(selectedDate) : view === 'month' ? monthQueryDays(month)
    : [new Date(month.getFullYear(), month.getMonth(), 1), new Date(month.getFullYear(), month.getMonth() + 1, 0)];
  const last = new Date(days[days.length - 1]); last.setHours(23, 59, 59, 999);
  return { from: days[0].toISOString(), to: last.toISOString() };
}
export function eventsInRange(events: AgendaEvent[], from: string, to: string) {
  return events.filter(event => event.isAllDay
    ? eventEndDate(event) >= toDateKey(new Date(from)) && eventStartDate(event) <= toDateKey(new Date(to))
    : Date.parse(event.end) >= Date.parse(from) && Date.parse(event.start) <= Date.parse(to));
}
export function listEventGroups(events: AgendaEvent[], firstDate: string, today: string) {
  const tomorrow = fromDateKey(today); tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = toDateKey(tomorrow);
  const groups = new Map<string, AgendaEvent[]>();
  [...events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id - b.id).forEach(event => {
    const start = eventStartDate(event);
    const day = start < firstDate ? firstDate : start;
    groups.set(day, [...(groups.get(day) ?? []), event]);
  });
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, events: items,
    section: date < today ? 'Dias anteriores' : date === today ? 'Hoje' : date === tomorrowKey ? 'Amanhã' : 'Próximos dias' }));
}

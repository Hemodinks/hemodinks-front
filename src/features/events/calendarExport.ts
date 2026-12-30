import type { AgendaEvent } from '../../types';
import { downloadBlob } from '../../shared/utils/downloadFile';
import { eventEndDate, eventStartDate } from './agendaUtils';
import { trackUsage } from '../usage/usageTracker';

// #416: "Adicionar à minha agenda". O evento sai do sistema e fica no calendário pessoal, então leva só o mínimo:
// "Cirurgia — iniciais", data, hora e hospital. Nunca o título/descrição livres do evento (podem ter nome completo,
// diagnóstico ou procedimento), CPF ou nome do paciente. Gerado no navegador: sem feed assinado (custo zero).
export type SurgeryContext = { nomePaciente?: string | null; hospital?: string | null };

export type CalendarExportEvent = {
  uid: string;
  summary: string;
  location: string;
  allDay: boolean;
  /** Dia inteiro: yyyyMMdd (fim exclusivo, como pede o RFC 5545); com hora: yyyyMMddTHHmmssZ (UTC). */
  start: string;
  end: string;
};

export function patientInitials(name?: string | null) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  const letters = parts.length === 1 ? [parts[0]] : [parts[0], parts[parts.length - 1]];
  return letters.map(part => part[0].toLocaleUpperCase('pt-BR')).join('');
}

const pad = (value: number) => String(value).padStart(2, '0');
const utcStamp = (date: Date) => `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
const compactDay = (dateKey: string) => dateKey.replaceAll('-', '');
const nextDay = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
};

export function buildSurgeryCalendarEvent(agendaEvent: AgendaEvent, context?: SurgeryContext | null): CalendarExportEvent {
  const initials = patientInitials(context?.nomePaciente);
  const summary = initials ? `Cirurgia — ${initials}` : 'Cirurgia';
  const location = context?.hospital?.trim() ?? '';
  const uid = `agenda-${agendaEvent.id}@hemodinks`;
  if (agendaEvent.isAllDay) {
    return { uid, summary, location, allDay: true, start: compactDay(eventStartDate(agendaEvent)), end: nextDay(eventEndDate(agendaEvent)) };
  }
  return { uid, summary, location, allDay: false, start: utcStamp(new Date(agendaEvent.start)), end: utcStamp(new Date(agendaEvent.end)) };
}

const escapeText = (value: string) => value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Linhas de até 75 octetos (RFC 5545 §3.1), sem partir um caractere UTF-8 ao meio.
function foldLine(line: string) {
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = chunks.length ? 74 : 75;
    if (size + bytes > limit) { chunks.push(current); current = ''; size = 0; }
    current += char;
    size += bytes;
  }
  chunks.push(current);
  return chunks.join('\r\n ');
}

export function buildIcs(event: CalendarExportEvent, now = new Date()) {
  const dateProp = (name: string, value: string) => event.allDay ? `${name};VALUE=DATE:${value}` : `${name}:${value}`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HemoDinks//Agenda//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${event.uid}`, `DTSTAMP:${utcStamp(now)}`, dateProp('DTSTART', event.start), dateProp('DTEND', event.end),
    `SUMMARY:${escapeText(event.summary)}`, ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

export function googleCalendarUrl(event: CalendarExportEvent) {
  const params = new URLSearchParams({ action: 'TEMPLATE', text: event.summary, dates: `${event.start}/${event.end}` });
  if (event.location) params.set('location', event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcs(event: CalendarExportEvent) {
  trackUsage('acao:exportar-evento-calendario');
  const day = event.start.slice(0, 8);
  downloadBlob(new Blob([buildIcs(event)], { type: 'text/calendar;charset=utf-8' }), `cirurgia-${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}.ics`);
}

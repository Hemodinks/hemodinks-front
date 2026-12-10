import { formatAllDayDates } from '../../shared/utils/dateFormatters';
import { parseAgendaDateTime } from './agendaDateTime';
import type { AgendaEvent, PublicHoliday } from '../../types';

export type AgendaFormData = {
  isAllDay: boolean;
  timeZoneId: string;
  title: string;
  description: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  notifyMedicalProfile: boolean;
  medicalUserId: string;
  notifyUser: boolean;
  reminderPeriodMinutes: string;
  notificationMessage: string;
  notifyAllAllowedRecipients: boolean;
  notificationUserIds: number[];
  notificationGroupIds: number[];
  sendEmailOnCreate: boolean;
  /** #461: undefined = sem vínculo (campo não enviado); null = desvincular; número = paciente vinculado. */
  pacienteId?: number | null;
  /** Nome só para exibir o vínculo vindo da ficha; não é enviado. */
  pacienteNome?: string;
};

export type AgendaSection = 'calendario' | 'cadastro';

export const weekdayLabels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
export const defaultReminderMinutes = '1440';

export function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function fromDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Só a primeira letra maiúscula ("Dezembro de 2026"); o text-transform: capitalize produzia "Dezembro De 2026".
export function capitalizeFirst(value: string) {
  return value ? value[0].toLocaleUpperCase('pt-BR') + value.slice(1) : value;
}

export function monthTitle(date: Date) {
  return capitalizeFirst(new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date));
}

export function selectedDayTitle(date: Date) {
  return capitalizeFirst(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date));
}

export function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toTimeInput(date: Date) {
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}

export function buildEmptyForm(
  dateKey = toDateKey(new Date()),
  isMedical = false,
  userId?: number,
  now = new Date(),
): AgendaFormData {
  const start = toDateKey(now) === dateKey ? new Date(now.getTime() + 60 * 60 * 1000) : new Date(`${dateKey}T09:00:00`);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  return {
    isAllDay: false, timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    title: '',
    description: '',
    startDate: toDateKey(start),
    startTime: toTimeInput(start),
    endDate: toDateKey(end),
    endTime: toTimeInput(end),
    notifyMedicalProfile: false,
    medicalUserId: isMedical && userId ? String(userId) : '',
    notifyUser: true,
    reminderPeriodMinutes: defaultReminderMinutes,
    notificationMessage: '',
    notifyAllAllowedRecipients: false,
    notificationUserIds: [],
    notificationGroupIds: [],
    sendEmailOnCreate: false,
  };
}

export function monthGrid(monthDate: Date) {
  const firstOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const start = new Date(firstOfMonth);
  start.setDate(start.getDate() - start.getDay());
  // Só as semanas que tocam o mês (4 a 6); antes eram sempre 42 dias, com uma linha inteira do mês seguinte.
  const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((firstOfMonth.getDay() + daysInMonth) / 7);

  return Array.from({ length: weeks * 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

export function eventTouchesDate(event: AgendaEvent, dateKey: string) {
  const startKey = eventStartDate(event);
  const endKey = eventEndDate(event);
  return startKey <= dateKey && endKey >= dateKey;
}

export function composeDateTime(dateKey: string, timeValue: string) {
  return parseAgendaDateTime(dateKey, timeValue) ?? new Date(Number.NaN);
}

export function getHolidayTitle(holiday?: PublicHoliday) {
  if (!holiday) {
    return '';
  }

  return holiday.localName || holiday.name;
}

export function eventStartDate(event: AgendaEvent) {
  return event.isAllDay && event.allDayStartDate ? event.allDayStartDate : toDateKey(new Date(event.start));
}
export function eventEndDate(event: AgendaEvent) {
  return event.isAllDay && event.allDayEndDate ? event.allDayEndDate : toDateKey(new Date(event.end));
}
export function allDayEventLabel(event: AgendaEvent) {
  return formatAllDayDates(eventStartDate(event), eventEndDate(event));
}

import { describe, expect, it } from 'vitest';
import type { AgendaEvent } from '../../types';
import { buildIcs, buildSurgeryCalendarEvent, googleCalendarUrl, patientInitials } from './calendarExport';

const event = (extra: Partial<AgendaEvent> = {}): AgendaEvent => ({ id: 31, userId: 1, userName: 'Ana', start: '2026-12-08T12:30:00Z', end: '2026-12-08T14:00:00Z',
  title: 'Cirurgia de Maria Aparecida da Silva — angioplastia, CPF 123.456.789-09', description: 'Diagnóstico: estenose; telefone 31 99999-0000',
  notifyMedicalProfile: false, notifyUser: false, isCompleted: false, createdAt: '2026-12-01T00:00:00Z', pacienteId: 7, ...extra });
const context = { nomePaciente: 'Maria Aparecida da Silva', hospital: 'Santa Genoveva - Mater Dei' };
const NOW = new Date('2026-12-11T10:00:00Z');

describe('exportação para o calendário (#416)', () => {
  it('usa só as iniciais do primeiro e do último nome', () => {
    expect(patientInitials('Maria Aparecida da Silva')).toBe('MS');
    expect(patientInitials('  joão ')).toBe('J');
    expect(patientInitials('')).toBe('');
    expect(patientInitials(null)).toBe('');
  });

  it('gera .ics válido com horário em UTC, quebra CRLF e conteúdo mínimo', () => {
    const ics = buildIcs(buildSurgeryCalendarEvent(event(), context), NOW);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.split('\r\n').filter(Boolean)).toEqual([
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HemoDinks//Agenda//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:agenda-31@hemodinks', 'DTSTAMP:20261211T100000Z', 'DTSTART:20261208T123000Z', 'DTEND:20261208T140000Z',
      'SUMMARY:Cirurgia — MS', 'LOCATION:Santa Genoveva - Mater Dei', 'END:VEVENT', 'END:VCALENDAR',
    ]);
  });

  it('nunca leva título, descrição, nome completo, CPF ou diagnóstico', () => {
    const exportEvent = buildSurgeryCalendarEvent(event(), context);
    for (const output of [buildIcs(exportEvent, NOW), decodeURIComponent(googleCalendarUrl(exportEvent).replace(/\+/g, ' '))]) {
      for (const sensitive of ['Maria', 'Aparecida', 'Silva', 'angioplastia', '123.456.789-09', 'CPF', 'Diagnóstico', 'estenose', '99999', 'Ana']) {
        expect(output).not.toContain(sensitive);
      }
    }
  });

  it('dia inteiro usa VALUE=DATE com fim exclusivo, inclusive na virada de mês', () => {
    const allDay = buildSurgeryCalendarEvent(event({ isAllDay: true, allDayStartDate: '2026-12-30', allDayEndDate: '2026-12-31' }), null);
    expect(allDay).toMatchObject({ allDay: true, start: '20261230', end: '20270101', summary: 'Cirurgia', location: '' });
    const ics = buildIcs(allDay, NOW);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261230\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101\r\n');
    expect(ics).not.toContain('LOCATION');
  });

  it('escapa caracteres especiais e dobra linhas longas em até 75 octetos', () => {
    const longHospital = 'Hospital São José; Unidade Centro, Bloco C — ala de hemodinâmica e cardiologia intervencionista';
    const ics = buildIcs(buildSurgeryCalendarEvent(event(), { nomePaciente: 'Ana Souza', hospital: longHospital }), NOW);
    const encoder = new TextEncoder();
    for (const line of ics.split('\r\n')) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('LOCATION:Hospital São José\\; Unidade Centro\\, Bloco C — ala de hemodinâmica e cardiologia intervencionista\r\n');
  });

  it('monta o link do Google Agenda já preenchido', () => {
    const url = new URL(googleCalendarUrl(buildSurgeryCalendarEvent(event(), context)));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      action: 'TEMPLATE', text: 'Cirurgia — MS', dates: '20261208T123000Z/20261208T140000Z', location: 'Santa Genoveva - Mater Dei',
    });
  });
});

import { expect, it } from 'vitest';
import type { AgendaEvent } from '../../types';
import { monthGrid } from './agendaUtils';
import { indexMonthEvents } from './agendaMonth';
const event = (id: number, start: string, end = start) => ({ id, title: `Evento ${id}`, start, end }) as AgendaEvent;
// Só as semanas que tocam o mês: setembro de 2026 ocupa 5 semanas (30/08 a 03/10), sem a linha extra de outubro.
it('indexes only the weeks that touch the month, including adjacent days', () => {
  const map = indexMonthEvents(monthGrid(new Date(2026, 8, 1)), []);
  expect(map.size).toBe(35);
  expect(map.get('2026-08-30')).toEqual([]);
  expect(map.get('2026-10-03')).toEqual([]);
  expect(map.has('2026-10-04')).toBe(false);
});
it('sorts several events and includes multi-day events through the last grid day', () => {
  const spanning = event(3, '2026-09-29T23:00:00', '2026-10-11T01:00:00');
  const map = indexMonthEvents(monthGrid(new Date(2026, 8, 1)), [event(2, '2026-09-26T14:00:00'), spanning, event(1, '2026-09-26T09:00:00')]);
  expect(map.get('2026-09-26')?.map(e => e.id)).toEqual([1, 2]);
  expect(map.get('2026-10-03')).toEqual([spanning]);
  expect(map.has('2026-10-04')).toBe(false);
});
it('uses 6 weeks only when the month needs them', () => {
  expect(monthGrid(new Date(2026, 7, 1))).toHaveLength(42); // agosto/2026 começa no sábado
  expect(monthGrid(new Date(2026, 1, 1))).toHaveLength(28); // fevereiro/2026 começa no domingo e tem 28 dias
});

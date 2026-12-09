import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PublicHoliday } from '../../types';
import { AgendaMonthHolidays } from './AgendaMonthHolidays';

const holiday = (date: string, localName: string): PublicHoliday => ({ date, localName, name: localName, global: true, types: ['Public'] });
const holidays = new Map([
  ['2026-11-20', holiday('2026-11-20', 'Dia da Consciência Negra')],
  ['2026-12-25', holiday('2026-12-25', 'Natal')],
  ['2027-01-01', holiday('2027-01-01', 'Confraternização Universal')],
]);

describe('AgendaMonthHolidays', () => {
  it('lista só os feriados do mês exibido e seleciona o dia ao clicar', () => {
    const onSelectDate = vi.fn();
    render(<AgendaMonthHolidays visibleMonth={new Date(2026, 11, 1)} holidayByDate={holidays} selectedDate="2026-12-09"
      loading={false} onSelectDate={onSelectDate} />);

    const section = screen.getByRole('region', { name: 'Feriados de dezembro' });
    const items = within(section).getAllByRole('button');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('Natal');
    expect(items[0]).toHaveTextContent(/25/);

    fireEvent.click(items[0]);
    expect(onSelectDate).toHaveBeenCalledWith(new Date(2026, 11, 25));
  });

  it('avisa quando o mês não tem feriado nacional', () => {
    render(<AgendaMonthHolidays visibleMonth={new Date(2026, 2, 1)} holidayByDate={holidays} selectedDate="2026-03-02"
      loading={false} onSelectDate={vi.fn()} />);
    expect(screen.getByText('Nenhum feriado nacional neste mês.')).toBeInTheDocument();
  });
});

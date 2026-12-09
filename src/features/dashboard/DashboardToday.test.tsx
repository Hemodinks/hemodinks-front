import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAgendaEvents, getSolicitacoesCirurgiaCalendario } from '../../services';
import type { AgendaEvent } from '../../types';
import { DashboardToday, todayEvents } from './DashboardToday';

vi.mock('../../services', () => ({ getAgendaEvents: vi.fn(), getSolicitacoesCirurgiaCalendario: vi.fn() }));

const now = new Date(2026, 11, 7, 9, 0);
const event = (id: number, title: string, start: Date, extra: Partial<AgendaEvent> = {}): AgendaEvent => ({
  id, userId: 1, userName: 'Ana', title, start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(),
  notifyMedicalProfile: false, notifyUser: false, isCompleted: false, createdAt: start.toISOString(), ...extra,
});

describe('DashboardToday', () => {
  beforeEach(() => {
    vi.mocked(getAgendaEvents).mockReset();
    vi.mocked(getSolicitacoesCirurgiaCalendario).mockReset();
  });

  it('lista os eventos abertos de hoje e as cirurgias solicitadas para o dia', async () => {
    vi.mocked(getAgendaEvents).mockResolvedValue([
      event(1, 'Cateterismo sala 2', new Date(2026, 11, 7, 14, 0)),
      event(2, 'Reunião concluída', new Date(2026, 11, 7, 8, 0), { isCompleted: true }),
      event(3, 'Plantão', new Date(2026, 11, 7, 0, 0), { isAllDay: true }),
    ]);
    vi.mocked(getSolicitacoesCirurgiaCalendario).mockResolvedValue([{ data: '2026-12-07', total: 3 }]);
    const onOpenAgenda = vi.fn();
    const onOpenPatientsList = vi.fn();
    render(<DashboardToday token="t" canAccessAgenda canAccessPatients onOpenAgenda={onOpenAgenda} onOpenPatientsList={onOpenPatientsList} now={now} />);

    const items = await screen.findAllByRole('listitem');
    expect(items.map(item => item.textContent)).toEqual([expect.stringContaining('Dia todoPlantão'), expect.stringContaining('Cateterismo sala 2')]);
    expect(screen.queryByText('Reunião concluída')).not.toBeInTheDocument();
    expect(getSolicitacoesCirurgiaCalendario).toHaveBeenCalledWith('t', '2026-12-07', '2026-12-07');

    await userEvent.click(screen.getByRole('button', { name: /3 cirurgias solicitadas para hoje/ }));
    expect(onOpenPatientsList).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Cateterismo sala 2/ }));
    expect(onOpenAgenda).toHaveBeenCalled();
  });

  it('não consulta pacientes sem acesso ao módulo e mostra o estado vazio da agenda', async () => {
    vi.mocked(getAgendaEvents).mockResolvedValue([]);
    render(<DashboardToday token="t" canAccessAgenda canAccessPatients={false} onOpenAgenda={vi.fn()} onOpenPatientsList={vi.fn()} now={now} />);

    expect(await screen.findByText('Nenhum evento em aberto na agenda hoje.')).toBeInTheDocument();
    expect(getSolicitacoesCirurgiaCalendario).not.toHaveBeenCalled();
    expect(screen.queryByText(/cirurgia/)).not.toBeInTheDocument();
  });

  it('dia vazio vira uma linha só, com atalhos para pacientes e agenda', async () => {
    vi.mocked(getAgendaEvents).mockResolvedValue([]);
    vi.mocked(getSolicitacoesCirurgiaCalendario).mockResolvedValue([]);
    const onOpenAgenda = vi.fn(); const onOpenPatientsList = vi.fn();
    render(<DashboardToday token="t" canAccessAgenda canAccessPatients onOpenAgenda={onOpenAgenda} onOpenPatientsList={onOpenPatientsList} now={now} />);

    expect(await screen.findByText('Nada para hoje: nenhuma cirurgia solicitada nem evento em aberto.')).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma cirurgia solicitada para hoje')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pacientes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Agenda' }));
    expect(onOpenPatientsList).toHaveBeenCalledOnce();
    expect(onOpenAgenda).toHaveBeenCalledOnce();
  });

  it('mantém a lista por módulo quando uma das consultas falha', async () => {
    vi.mocked(getAgendaEvents).mockRejectedValue(new Error('falhou'));
    vi.mocked(getSolicitacoesCirurgiaCalendario).mockResolvedValue([]);
    render(<DashboardToday token="t" canAccessAgenda canAccessPatients onOpenAgenda={vi.fn()} onOpenPatientsList={vi.fn()} now={now} />);
    expect(await screen.findByRole('button', { name: /Nenhuma cirurgia solicitada para hoje/ })).toBeInTheDocument();
    expect(screen.queryByText(/Nada para hoje/)).not.toBeInTheDocument();
  });

  it('avisa quando nada pôde ser consultado', async () => {
    vi.mocked(getAgendaEvents).mockRejectedValue(new Error('falhou'));
    vi.mocked(getSolicitacoesCirurgiaCalendario).mockRejectedValue(new Error('falhou'));
    render(<DashboardToday token="t" canAccessAgenda canAccessPatients onOpenAgenda={vi.fn()} onOpenPatientsList={vi.fn()} now={now} />);
    expect(await screen.findByText('Não foi possível consultar o dia agora.')).toBeInTheDocument();
  });

  it('ordena dia todo antes dos horários e ignora concluídos', () => {
    const list = todayEvents([event(1, 'B', new Date(2026, 11, 7, 15)), event(2, 'A', new Date(2026, 11, 7, 10)),
      event(3, 'C', new Date(2026, 11, 7), { isAllDay: true }), event(4, 'D', new Date(2026, 11, 7, 7), { isCompleted: true })]);
    expect(list.map(item => item.title)).toEqual(['C', 'A', 'B']);
  });
});

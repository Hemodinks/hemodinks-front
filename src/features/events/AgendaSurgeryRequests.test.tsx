import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { AuthSession, Paciente } from '../../types';
import * as patients from '../../services/patientsService';
import { AgendaSurgeryRequestsDialog } from './AgendaSurgeryRequestsDialog';
import { AgendaMonthGrid } from './AgendaMonthGrid';
import { monthGrid } from './agendaUtils';

vi.mock('../../services/patientsService', () => ({ getPacientes: vi.fn(), getSolicitacoesCirurgiaCalendario: vi.fn() }));
const session = { token: 'token', user: { id: 1, clinicaId: 1 } } as AuthSession;
const patient = (id: number, nome: string, extra: Partial<Paciente> = {}) => ({
  id, nomePaciente: nome, data: '2026-12-03T00:00:00', tipoCirurgia: 'Eletiva', statusCirurgia: 'NaoConsolidada',
  medico: 'Dra. Ana', hospital: 'Hospital Central', convenio: 'Unimed', procedimentos: [{ procedimento: 'Angioplastia' }],
  ...extra,
}) as Paciente;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(patients.getPacientes).mockImplementation(async (_token, query) => {
    const items = [patient(1, 'Bruno Lima'), patient(2, 'Carla Souza', { statusCirurgia: 'Consolidada', dataAtendimento: '2026-12-10T00:00:00' })];
    const page = query?.page ?? 1;
    return { items: [items[page - 1]], page, pageSize: 1, totalItems: 2, totalPages: 2 };
  });
});

it('lists the day patients one per page using the request-date filter', async () => {
  render(<AgendaSurgeryRequestsDialog session={session} date="2026-12-03" onClose={vi.fn()} />);
  expect(await screen.findByRole('heading', { name: 'Bruno Lima' })).toBeVisible();
  expect(patients.getPacientes).toHaveBeenCalledWith('token', expect.objectContaining({
    page: 1, pageSize: 1, dataSolicitacaoInicio: '2026-12-03', dataSolicitacaoFinal: '2026-12-03',
  }));
  expect(screen.getByText('03/12/2026')).toBeVisible();
  expect(screen.getByText('Aguardando')).toBeVisible();
  expect(screen.getByText('Angioplastia')).toBeVisible();
  expect(screen.getByText('Paciente 1 de 2')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Paciente anterior' })).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: 'Próximo paciente' }));
  expect(await screen.findByRole('heading', { name: 'Carla Souza' })).toBeVisible();
  expect(screen.getByText('10/12/2026')).toBeVisible();
  expect(screen.getByText('7 dias depois')).toBeVisible();
  expect(screen.getByText('Paciente 2 de 2')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Próximo paciente' })).toBeDisabled();
});

it('hides pagination for a single patient and shows API errors', async () => {
  vi.mocked(patients.getPacientes).mockResolvedValueOnce({ items: [patient(1, 'Bruno Lima')], page: 1, pageSize: 1, totalItems: 1, totalPages: 1 });
  const { unmount } = render(<AgendaSurgeryRequestsDialog session={session} date="2026-12-03" onClose={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Bruno Lima' });
  expect(screen.queryByText(/Paciente 1 de/)).not.toBeInTheDocument();
  unmount();

  vi.mocked(patients.getPacientes).mockRejectedValueOnce(new Error('Sem permissão.'));
  render(<AgendaSurgeryRequestsDialog session={session} date="2026-12-03" onClose={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem permissão.');
});

it('marks days with requested surgeries and opens them from the grid', async () => {
  const onOpenSurgeries = vi.fn();
  const onSelectDate = vi.fn();
  render(<AgendaMonthGrid days={monthGrid(new Date(2026, 11, 1))} visibleMonth={new Date(2026, 11, 1)} events={[]} selectedDate="2026-12-01"
    todayKey="2026-12-01" holidayByDate={new Map()} loading={false} onSelectDate={onSelectDate} onCreateOnDate={vi.fn()} onReveal={vi.fn()}
    surgeryCounts={new Map([['2026-12-03', 2]])} onOpenSurgeries={onOpenSurgeries} />);
  const chips = screen.getAllByRole('button', { name: /cirurgias? solicitadas? em/ });
  expect(chips).toHaveLength(1);
  fireEvent.click(chips[0]);
  await waitFor(() => expect(onOpenSurgeries).toHaveBeenCalledWith('2026-12-03'));
  expect(onSelectDate).toHaveBeenCalledWith(new Date(2026, 11, 3));
});

it('shows no surgery markers when the profile cannot view patients', () => {
  render(<AgendaMonthGrid days={monthGrid(new Date(2026, 11, 1))} visibleMonth={new Date(2026, 11, 1)} events={[]} selectedDate="2026-12-01"
    todayKey="2026-12-01" holidayByDate={new Map()} loading={false} onSelectDate={vi.fn()} onCreateOnDate={vi.fn()} onReveal={vi.fn()} />);
  expect(screen.queryByRole('button', { name: /cirurgias? solicitadas? em/ })).not.toBeInTheDocument();
});

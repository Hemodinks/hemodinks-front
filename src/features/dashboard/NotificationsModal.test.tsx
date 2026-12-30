import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DashboardNotification } from '../../types';
import { NotificationsModal } from './NotificationsModal';

// Relógio fixo ao meio-dia local: com o relógio real, "30 horas atrás" cai em anteontem antes das 6h e "1 hora atrás"
// em ontem logo após a meia-noite, e o CI (UTC) quebrava das 21h às 3h de Brasília. Só Date é falsificado (userEvent usa timers).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12, 0, 0));
});
afterEach(() => { vi.useRealTimers(); });

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const base = { pacienteId: 0, nomePaciente: '' };
const buildNotifications = (): DashboardNotification[] => [
  { ...base, id: 1, tipo: 'NotificacaoAgenda', titulo: 'Reunião', mensagem: 'Amanhã às 8h.', autor: 'Dra. Ana', data: hoursAgo(1), dataLeitura: null },
  { ...base, id: 2, tipo: 'ObservacaoPaciente', titulo: 'Observacao do paciente', mensagem: 'Verificar dor.', pacienteId: 9, nomePaciente: 'Maria', data: hoursAgo(30), dataLeitura: '2026-12-01T10:00:00Z' },
  { ...base, id: 3, tipo: 'PagamentoPendente', titulo: 'Pagamento pendente', mensagem: 'Paciente José possui pagamento pendente.', pacienteId: 7, nomePaciente: 'José', data: hoursAgo(200) },
];

it('filtra mensagens e pendências, agrupa por data e só marca "não lida" em mensagens', async () => {
  const notifications = buildNotifications();
  const user = userEvent.setup();
  const onOpenAgenda = vi.fn();
  const onOpenObservation = vi.fn();
  const onClose = vi.fn();
  render(<NotificationsModal notifications={notifications} loading={false} error="" markedReadCount={1}
    onOpenObservation={onOpenObservation} onOpenAgenda={onOpenAgenda} onClose={onClose} />);
  const dialog = screen.getByRole('dialog', { name: 'Notificações' });

  expect(within(dialog).getByRole('status')).toHaveTextContent('1 mensagem marcada como lida.');
  expect(within(dialog).getByRole('region', { name: 'Hoje' })).toHaveTextContent('Reunião');
  expect(within(dialog).getByRole('region', { name: 'Ontem' })).toHaveTextContent('Observação do paciente');
  expect(within(dialog).getByRole('region', { name: 'Anteriores' })).toHaveTextContent('Pagamento pendente');
  expect(within(dialog).getAllByText('Não lida')).toHaveLength(1);
  // Sem acesso ao faturamento: o pagamento aparece, mas não é clicável; nome do paciente sem repetir.
  expect(within(dialog).queryByRole('button', { name: /Pagamento pendente/ })).not.toBeInTheDocument();
  expect(within(dialog).queryByText('Paciente José possui pagamento pendente.')).not.toBeInTheDocument();

  await user.click(within(dialog).getByRole('button', { name: 'Pendências 1' }));
  expect(within(dialog).queryByText('Reunião')).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Mensagens 2' }));
  await user.click(within(dialog).getByRole('button', { name: /Reunião.*Abrir agenda/ }));
  expect(onClose).toHaveBeenCalled();
  expect(onOpenAgenda).toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: /Observação do paciente.*Abrir conversa/ }));
  expect(onOpenObservation).toHaveBeenCalledWith(9);
});

it('mostra estado vazio', () => {
  render(<NotificationsModal notifications={[]} loading={false} error="" onOpenObservation={vi.fn()} onClose={vi.fn()} />);
  expect(screen.getByText('Tudo em dia')).toBeVisible();
});

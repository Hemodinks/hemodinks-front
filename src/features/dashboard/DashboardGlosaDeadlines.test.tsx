import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { DashboardNotification } from '../../types';
import { DashboardGlosaDeadlines } from './DashboardGlosaDeadlines';
import { NotificationsModal } from './NotificationsModal';
import { toSurgicalBilling } from './surgicalBilling';

const recursos = {
  aVencer: 1, vencidos: 1,
  itens: [
    { pacienteId: 7, nomePaciente: 'José', convenio: 'Amil', valorGlosa: 150, prazoRecursoGlosa: '2026-11-20', vencido: true },
    { pacienteId: 9, nomePaciente: 'Maria', convenio: null, valorGlosa: null, prazoRecursoGlosa: '2026-12-04', vencido: false },
  ],
};

it('lista os prazos de recurso de glosa com situação em texto e abre o paciente', async () => {
  const user = userEvent.setup();
  const onOpenPatient = vi.fn();
  render(<DashboardGlosaDeadlines recursos={recursos} onOpenPatient={onOpenPatient} />);
  const section = screen.getByRole('region', { name: 'Prazos de recurso de glosa' });

  expect(section).toHaveTextContent('1 vencido · 1 vencendo em até 7 dias');
  await user.click(within(section).getByRole('button', { name: /José · Amil · .*150,00 · Venceu em 20\/11\/2026/ }));
  expect(onOpenPatient).toHaveBeenCalledWith(7);
  expect(within(section).getByRole('button', { name: 'Maria · Vence em 04/12/2026' })).toBeInTheDocument();
});

it('sem acesso a pacientes só informa, e sem itens não mostra o bloco', () => {
  const { rerender } = render(<DashboardGlosaDeadlines recursos={recursos} />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByText(/José · Amil/)).toBeVisible();

  rerender(<DashboardGlosaDeadlines recursos={{ aVencer: 0, vencidos: 0, itens: [] }} />);
  expect(screen.queryByRole('region', { name: 'Prazos de recurso de glosa' })).not.toBeInTheDocument();
});

it('lê os campos de glosa do resumo do painel (ausentes em API antiga)', () => {
  const base = { usersCount: 0, activeUsersCount: 0, pacientesCount: 0, activePatientsCount: 0, pendingPaymentsCount: 0,
    patientFilesCount: 0, upcomingEventsCount: 0, cirurgiasNaoConsolidadasCount: 1, cirurgiasAReceberCount: 2 };
  expect(toSurgicalBilling({ ...base, glosasPrazoAVencerCount: 1, glosasPrazoVencidoCount: 1, glosasPrazoRecurso: recursos.itens })?.recursosGlosa)
    .toEqual(recursos);
  expect(toSurgicalBilling(base)?.recursosGlosa).toEqual({ aVencer: 0, vencidos: 0, itens: [] });
});

it('notificação de prazo de glosa é pendência e abre o paciente', async () => {
  const user = userEvent.setup();
  const onOpenPatient = vi.fn();
  const onClose = vi.fn();
  const notifications: DashboardNotification[] = [{
    id: 7, tipo: 'PrazoRecursoGlosa', titulo: 'Prazo de recurso de glosa vencido', mensagem: 'Recurso da glosa de José (Amil) ate 20/11/2026.',
    pacienteId: 7, nomePaciente: 'José', data: '2026-11-20T00:00:00',
  }];
  render(<NotificationsModal notifications={notifications} loading={false} error="" onOpenObservation={vi.fn()}
    onOpenPatient={onOpenPatient} onClose={onClose} />);
  const dialog = screen.getByRole('dialog', { name: 'Notificações' });

  expect(within(dialog).getByRole('button', { name: 'Pendências 1' })).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: /Prazo de recurso de glosa vencido.*Abrir paciente/ }));
  expect(onClose).toHaveBeenCalled();
  expect(onOpenPatient).toHaveBeenCalledWith(7);
});

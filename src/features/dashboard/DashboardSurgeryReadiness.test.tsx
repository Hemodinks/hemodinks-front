import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { DashboardNotification, DashboardSummary } from '../../types';
import { DashboardSurgeryReadiness } from './DashboardSurgeryReadiness';
import { NotificationsModal } from './NotificationsModal';
import { toSurgeryReadiness } from './surgicalBilling';

const readiness = {
  total: 3, dias: 7,
  itens: [
    { eventId: 4, pacienteId: 9, nomePaciente: 'Maria', dataCirurgia: '2026-12-02T00:00:00', diaInteiro: true, pendencias: ['Guia', 'Documento'] as const },
    { eventId: 5, pacienteId: 7, nomePaciente: 'José', dataCirurgia: '2026-12-03T13:30:00Z', diaInteiro: false, pendencias: ['Opme'] as const },
  ].map((item) => ({ ...item, pendencias: [...item.pendencias] })),
};

it('lista as cirurgias com o que falta, em texto, e abre a ficha do paciente', async () => {
  const user = userEvent.setup();
  const onOpenPatient = vi.fn();
  render(<DashboardSurgeryReadiness readiness={readiness} onOpenPatient={onOpenPatient} />);
  const section = screen.getByRole('region', { name: 'Antes da cirurgia' });

  expect(section).toHaveTextContent('3 cirurgias dos próximos 7 dias com pendência (mostrando 2)');
  // Dia inteiro mantém a data civil, sem trocar de dia pelo fuso.
  await user.click(within(section).getByRole('button', { name: /Maria · .*02\/12.* · sem guia, sem documento/ }));
  expect(onOpenPatient).toHaveBeenCalledWith(9);
  expect(within(section).getByRole('button', { name: /José · .* · sem OPME/ })).toBeInTheDocument();
});

it('sem acesso a pacientes só informa; sem itens não mostra o bloco', () => {
  const { rerender } = render(<DashboardSurgeryReadiness readiness={readiness} />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  rerender(<DashboardSurgeryReadiness readiness={{ total: 0, dias: 7, itens: [] }} />);
  expect(screen.queryByRole('region', { name: 'Antes da cirurgia' })).not.toBeInTheDocument();
});

it('lê as pendências do resumo e ignora API antiga ou perfil sem acesso', () => {
  const base: DashboardSummary = { usersCount: 0, activeUsersCount: 0, pacientesCount: 0, activePatientsCount: 0,
    pendingPaymentsCount: 0, patientFilesCount: 0, upcomingEventsCount: 0 };
  expect(toSurgeryReadiness(base)).toBeNull();
  expect(toSurgeryReadiness({ ...base, pendenciasCirurgia: null })).toBeNull();
  expect(toSurgeryReadiness({ ...base, cirurgiasComPendenciaCount: 3, pendenciasCirurgiaDias: 7, pendenciasCirurgia: readiness.itens }))
    .toEqual(readiness);
});

it('aviso agregado de pendências é pendência e leva ao painel', async () => {
  const user = userEvent.setup();
  const onOpenDashboard = vi.fn();
  const onClose = vi.fn();
  const notifications: DashboardNotification[] = [{
    id: 0, tipo: 'PendenciaCirurgia', titulo: 'Cirurgias com pendencia',
    mensagem: '2 cirurgias dos proximos 7 dias sem guia, OPME ou documento.', pacienteId: 0, nomePaciente: '',
    // eslint-disable-next-line no-restricted-syntax -- só o tipo (pendência) importa, não o grupo de data
    data: new Date().toISOString(),
  }];
  render(<NotificationsModal notifications={notifications} loading={false} error="" onOpenObservation={vi.fn()}
    onOpenDashboard={onOpenDashboard} onClose={onClose} />);
  const dialog = screen.getByRole('dialog', { name: 'Notificações' });

  expect(within(dialog).getByRole('button', { name: 'Pendências 1' })).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: /Cirurgias com pendencia.*Ver no painel/ }));
  expect(onClose).toHaveBeenCalled();
  expect(onOpenDashboard).toHaveBeenCalled();
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LayoutDashboard, CalendarDays } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPacientes } from '../services';
import { CommandPalette } from './CommandPalette';
import { buildCommandPaletteModules } from './commandPaletteModules';

vi.mock('../services', () => ({ getPacientes: vi.fn() }));

const page = (items: { id: number; nomePaciente: string }[]) => ({ items, page: 1, pageSize: 6, totalItems: items.length, totalPages: 1 });

describe('CommandPalette', () => {
  // Bloco com chaves: um valor devolvido pelo beforeEach seria executado pelo Vitest como limpeza.
  beforeEach(() => { vi.mocked(getPacientes).mockReset(); });

  it('filtra módulos sem acento e abre com Enter', async () => {
    const openAgenda = vi.fn();
    const onClose = vi.fn();
    render(<CommandPalette token="t" onClose={onClose} modules={[
      { id: 'dashboard', label: 'Painel', icon: LayoutDashboard, onOpen: vi.fn() },
      { id: 'agenda', label: 'Agenda e notificações', icon: CalendarDays, onOpen: openAgenda },
    ]} />);
    const input = screen.getByRole('combobox', { name: 'Buscar módulo' });
    await userEvent.type(input, 'notificacoes');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{Enter}');
    expect(onClose).toHaveBeenCalled();
    expect(openAgenda).toHaveBeenCalled();
    expect(getPacientes).not.toHaveBeenCalled();
  });

  it('busca pacientes pelo nome e navega com as setas', async () => {
    vi.mocked(getPacientes).mockResolvedValue(page([{ id: 7, nomePaciente: 'MARIA SOUZA' }, { id: 8, nomePaciente: 'mariana lima' }]) as never);
    const onOpenPatient = vi.fn();
    render(<CommandPalette token="tok" onClose={vi.fn()} onOpenPatient={onOpenPatient} modules={[]} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Buscar módulo ou paciente' }), 'mari');

    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2));
    expect(getPacientes).toHaveBeenLastCalledWith('tok', { search: 'mari', page: 1, pageSize: 6 });
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    expect(onOpenPatient).toHaveBeenCalledWith(8);
  });

  it('avisa quando a busca de pacientes falha', async () => {
    vi.mocked(getPacientes).mockImplementation(async () => { throw new Error('Falha simulada'); });
    render(<CommandPalette token="t" onClose={vi.fn()} onOpenPatient={vi.fn()} modules={[]} />);
    await userEvent.type(screen.getByRole('combobox'), 'jo');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Não foi possível buscar pacientes agora.'));
  });
});

describe('buildCommandPaletteModules', () => {
  const actions = Object.fromEntries(['onOpenDashboard', 'onOpenPatientsList', 'onOpenPatientAudit', 'onOpenBilling', 'onOpenReports', 'onOpenBillingHistory',
    'onOpenMedicalGroups', 'onOpenAgenda', 'onOpenUsersList', 'onOpenMyProfile', 'onOpenClinics', 'onOpenSettings', 'onOpenTutorials'].map(key => [key, vi.fn()])) as never;
  const none = { canAccessDashboard: false, canAccessPatients: false, canAccessPatientAudit: false, canAccessUsers: false, canEditOwnUser: false,
    canAccessBilling: false, canAccessMedicalGroups: false, canAccessAgenda: false, canAccessClinics: false, canAccessSettings: false };

  it('só lista o que o perfil acessa (tutoriais sempre)', () => {
    expect(buildCommandPaletteModules(none, actions).map(module => module.id)).toEqual(['tutorials']);
    expect(buildCommandPaletteModules({ ...none, canAccessPatientAudit: true }, actions).map(module => module.id)).toEqual(['tutorials']);
    expect(buildCommandPaletteModules({ ...none, canAccessBilling: true, canAccessAgenda: true }, actions).map(module => module.id))
      .toEqual(['billing', 'reports', 'billingHistory', 'agenda', 'tutorials']);
  });
});

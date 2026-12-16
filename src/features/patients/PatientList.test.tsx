import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { basePaciente } from '../../test/appTestData';
import { PatientList } from './PatientList';
import type { PatientListProps } from './patientListTypes';
import { emptyPacienteFilters } from './patientUtils';

function props(overrides: Partial<PatientListProps> = {}): PatientListProps {
  return {
    pacientes: [basePaciente], pacientesLoading: false, pacientesError: '', pacienteSuccessMessage: '',
    pacientesTotalItems: 21, pacienteVisibleStart: 1, pacienteVisibleEnd: 10, pacienteCurrentPage: 1, pacienteTotalPages: 3,
    pacienteSearchTerm: '', sortBy: '', sortDirection: 'desc', pacienteFilters: emptyPacienteFilters,
    pacienteExportLoading: null, pacienteExportScope: 'visible', sessionToken: 'clinic-token',
    canCreatePatients: true, canEditPatients: true, canDeletePatients: true, canManageObservacoes: true,
    patientReadOnly: false, isAdmin: true, isTeam: false, medicalUsers: [], convenios: [],
    onSearchChange: vi.fn(), onFiltersChange: vi.fn(), onClearFilters: vi.fn(), onExportScopeChange: vi.fn(),
    onPageChange: vi.fn(), onSortChange: vi.fn(), onRefresh: vi.fn(), onImported: vi.fn(), onOpenNewPacienteForm: vi.fn(),
    onExportPacientes: vi.fn(), onEditPaciente: vi.fn(), onDeletePaciente: vi.fn(), onReativarPaciente: vi.fn(), onOpenPacienteFiles: vi.fn(),
    onOpenPacienteObservacoes: vi.fn(), onSelectPatientInfo: vi.fn(), ...overrides,
  };
}

describe('listagem de pacientes', () => {
  it('mantém Editar direto logo após o nome e leva Inativar para o menu "Mais ações" no fim da linha', async () => {
    const state = props();
    render(<PatientList {...state} />);
    const cells = within(screen.getByText('Paciente Hemodinks').closest('tr')!).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent('Paciente Hemodinks');
    const edit = within(cells[1]).getByRole('button', { name: 'Editar Paciente Hemodinks' });
    expect(edit).toHaveAttribute('title', 'Editar');
    await userEvent.click(edit);
    expect(within(cells[1]).queryByRole('button', { name: 'Inativar Paciente Hemodinks' })).not.toBeInTheDocument();
    const more = within(cells.at(-1)!).getByRole('button', { name: 'Mais ações de Paciente Hemodinks' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('group', { name: 'Ações de Paciente Hemodinks' });
    await userEvent.click(within(menu).getByRole('button', { name: 'Inativar Paciente Hemodinks' }));
    expect(state.onEditPaciente).toHaveBeenCalledWith(basePaciente);
    expect(state.onDeletePaciente).toHaveBeenCalledWith(basePaciente);
    expect(screen.queryByRole('group', { name: 'Ações de Paciente Hemodinks' })).not.toBeInTheDocument();
  });

  it('menu "Mais ações" fecha com Escape e devolve o foco ao botão', async () => {
    render(<PatientList {...props()} />);
    const more = screen.getByRole('button', { name: 'Mais ações de Paciente Hemodinks' });
    await userEvent.click(more);
    const menu = screen.getByRole('group', { name: 'Ações de Paciente Hemodinks' });
    expect(within(menu).getByRole('button', { name: 'Observações de Paciente Hemodinks' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Ações de Paciente Hemodinks' })).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });

  it('o nome abre as informações adicionais e anexos/observações não lidas aparecem como selos só quando existem', async () => {
    const withExtras = { ...basePaciente, arquivosCount: 2, observacoesNaoLidasCount: 3 };
    const state = props({ pacientes: [withExtras] });
    const { unmount } = render(<PatientList {...state} />);
    const nameButton = screen.getByRole('button', { name: 'Paciente Hemodinks' });
    expect(nameButton).toHaveAccessibleDescription('Abre as informações adicionais do paciente');
    expect(screen.getByRole('cell', { name: 'Paciente Hemodinks' })).toBeInTheDocument();
    await userEvent.click(nameButton);
    expect(state.onSelectPatientInfo).toHaveBeenCalledWith(withExtras);
    const actionsCell = within(nameButton.closest('tr')!).getAllByRole('cell')[1];
    await userEvent.click(within(actionsCell).getByRole('button', { name: 'Arquivos anexos de Paciente Hemodinks' }));
    expect(state.onOpenPacienteFiles).toHaveBeenCalledWith(withExtras);
    await userEvent.click(screen.getByRole('button', { name: 'Observações não lidas de Paciente Hemodinks' }));
    expect(state.onOpenPacienteObservacoes).toHaveBeenCalledWith(withExtras);
    unmount();
    render(<PatientList {...props({ pacientes: [{ ...basePaciente, arquivosCount: 0, observacoesNaoLidasCount: 0 }] })} />);
    expect(screen.queryByRole('button', { name: /^Arquivos anexos de|^Observações não lidas de/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Arquivos|Info|Obs\./ })).not.toBeInTheDocument();
  });

  it('preserva visualização sem oferecer criação, edição ou exclusão sem permissão', () => {
    render(<PatientList {...props({ canCreatePatients: false, canEditPatients: false, canDeletePatients: false, canManageObservacoes: false, patientReadOnly: true })} />);
    expect(screen.getByRole('button', { name: 'Visualizar Paciente Hemodinks' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Editar|Inativar|Reativar|Novo paciente|Mais ações/ })).not.toBeInTheDocument();
  });

  it('paciente inativado mostra selo e oferece Reativar em vez de Inativar ao administrador', async () => {
    const inactive = { ...basePaciente, inativado: true, inativadoEm: '2026-11-23T15:00:00Z' };
    const state = props({ pacientes: [inactive] });
    render(<PatientList {...state} />);
    const row = screen.getByText('Paciente Hemodinks').closest('tr')!;
    expect(within(row).getByText('Inativo')).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Mais ações de Paciente Hemodinks' }));
    const menu = screen.getByRole('group', { name: 'Ações de Paciente Hemodinks' });
    expect(within(menu).queryByRole('button', { name: 'Inativar Paciente Hemodinks' })).not.toBeInTheDocument();
    await userEvent.click(within(menu).getByRole('button', { name: 'Reativar Paciente Hemodinks' }));
    expect(state.onReativarPaciente).toHaveBeenCalledWith(inactive);
    expect(state.onDeletePaciente).not.toHaveBeenCalled();
  });

  it('filtros começam fechados, abrem pelo botão da barra e o de situação aparece só para administrador', async () => {
    const state = props();
    const { unmount } = render(<PatientList {...state} />);
    const toggle = screen.getByRole('button', { name: /^Filtros de pacientes/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox', { name: 'Situação do cadastro' })).not.toBeInTheDocument();
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const situacao = screen.getByRole('combobox', { name: 'Situação do cadastro' });
    expect(situacao).toHaveValue('ativos');
    await userEvent.selectOptions(situacao, 'inativos');
    const update = vi.mocked(state.onFiltersChange).mock.calls.at(-1)![0] as (current: typeof emptyPacienteFilters) => typeof emptyPacienteFilters;
    expect(update(emptyPacienteFilters).situacao).toBe('inativos');
    unmount();
    render(<PatientList {...props({ isAdmin: false })} />);
    await userEvent.click(screen.getByRole('button', { name: /^Filtros de pacientes/ }));
    expect(screen.queryByRole('combobox', { name: 'Situação do cadastro' })).not.toBeInTheDocument();
  });

  it('mostra os filtros aplicados como etiquetas removíveis, conta no botão e muda o título para "encontrados"', async () => {
    const filters = { ...emptyPacienteFilters, tipoCirurgia: 'Eletiva' as const, convenioIds: [7], situacao: 'inativos' as const };
    const convenios = [{ idConvenio: 7, descricaoConvenio: 'Unimed' }] as PatientListProps['convenios'];
    const state = props({ pacienteFilters: filters, convenios });
    render(<PatientList {...state} />);
    expect(screen.getByRole('heading', { name: '21 encontrados' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros de pacientes (3 ativos)' })).toBeInTheDocument();
    const applied = screen.getByRole('group', { name: 'Filtros aplicados' });
    await userEvent.click(within(applied).getByRole('button', { name: 'Remover filtro Convênio: Unimed' }));
    const update = vi.mocked(state.onFiltersChange).mock.calls.at(-1)![0] as (current: typeof filters) => typeof filters;
    expect(update(filters)).toEqual({ ...filters, convenioIds: [] });
    expect(within(applied).getByRole('button', { name: 'Remover filtro Tipo: Eletiva' })).toBeInTheDocument();
    expect(within(applied).getByRole('button', { name: 'Remover filtro Situação: Inativos' })).toBeInTheDocument();
    await userEvent.click(within(applied).getByRole('button', { name: 'Limpar filtros' }));
    expect(state.onClearFilters).toHaveBeenCalledOnce();
  });

  it('sem filtros nem busca não mostra etiquetas e mantém "cadastrados"', () => {
    render(<PatientList {...props()} />);
    expect(screen.getByRole('heading', { name: '21 cadastrados' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filtros aplicados' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).not.toBeInTheDocument();
  });

  it('bloqueia paginação, atualização e exportação enquanto carrega', () => {
    render(<PatientList {...props({ pacientesLoading: true })} />);
    expect(screen.getByText('Carregando pacientes...')).toHaveAttribute('role', 'status');
    for (const name of ['Exportar', 'Próxima página de pacientes', 'Atualizar lista de pacientes']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('anuncia exportação, bloqueia os dois formatos e a mudança de escopo', async () => {
    render(<PatientList {...props({ pacienteExportLoading: 'pdf' })} />);
    expect(screen.getByText('Gerando PDF da listagem…')).toHaveAttribute('role', 'status');
    await userEvent.click(screen.getByRole('button', { name: 'Exportar' }));
    const group = screen.getByRole('group', { name: 'Exportações da listagem' });
    for (const button of within(group).getAllByRole('button')) expect(button).toBeDisabled();
    expect(within(group).getByRole('combobox', { name: 'Escopo da exportação' })).toBeDisabled();
  });

  it('preserva busca, exportação e paginação sem alterar seus callbacks', async () => {
    const state = props();
    render(<PatientList {...state} />);
    await userEvent.type(screen.getByLabelText('Buscar pacientes'), 'A');
    expect(state.onSearchChange).toHaveBeenCalledWith('A');
    const exportButton = screen.getByRole('button', { name: 'Exportar' });
    await userEvent.click(exportButton);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Escopo da exportação' }), 'all');
    expect(state.onExportScopeChange).toHaveBeenCalledWith('all');
    await userEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    expect(screen.queryByRole('group', { name: 'Exportações da listagem' })).not.toBeInTheDocument();
    await userEvent.click(exportButton);
    await userEvent.click(screen.getByRole('button', { name: 'Exportar Planilha' }));
    expect(vi.mocked(state.onExportPacientes).mock.calls).toEqual([['pdf'], ['xlsx']]);
    expect(screen.getByRole('button', { name: 'Página anterior de pacientes' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Próxima página de pacientes' }));
    expect(state.onPageChange).toHaveBeenCalledWith(expect.any(Function));
  });

  it('exibe erro e resultado vazio com feedback acessível', () => {
    render(<PatientList {...props({ pacientes: [], pacientesError: 'Falha ao carregar pacientes.' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Falha ao carregar pacientes.');
    expect(screen.getByText('Nenhum paciente encontrado.')).toHaveAttribute('role', 'status');
  });
});

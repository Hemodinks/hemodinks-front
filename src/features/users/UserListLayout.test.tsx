import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AuthSession, User, UserFormData } from '../../types';
import { UserList } from './UserList';
import { UserForm } from './UserForm';
import { emptyUserForm } from './userUtils';

vi.mock('../../services/usersService', () => ({ generateTemporaryPassword: vi.fn() }));

const medico = { id: 3, nome: 'ana costa', email: 'ana.costa@example.test', ativo: true, perfilId: 2, perfilNome: 'Médicos' } as User;
const inativo = { id: 4, nome: 'Bruno Lima', email: 'bruno@example.test', ativo: false, perfilId: 4, perfilNome: 'Controller' } as User;

function renderList(overrides: Partial<Parameters<typeof UserList>[0]> = {}) {
  const props = {
    users: [medico, inativo], usersLoading: false, usersError: '', successMessage: '', usersTotalItems: 2, visibleStart: 1,
    visibleEnd: 2, currentPage: 1, totalPages: 1, searchTerm: '', sortBy: 'nome', sortDirection: 'asc' as const, sessionToken: 'token',
    canManageUsers: true, onSearchChange: vi.fn(), onPageChange: vi.fn(), onSortChange: vi.fn(), onRefresh: vi.fn(),
    onOpenNewUserForm: vi.fn(), onEditUser: vi.fn(), onDeleteUser: vi.fn(), onSelectInfoUser: vi.fn(), onSelectContactUser: vi.fn(),
    onProfileFilterChange: vi.fn(), onPageSizeChange: vi.fn(), ...overrides,
  };
  render(<UserList {...props} />);
  return props;
}

describe('lista de usuários', () => {
  it('mostra nome com e-mail, situação e ações no fim, sem as colunas de ícones', () => {
    renderList();
    expect(screen.getByRole('heading', { name: '2 usuários cadastrados' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent?.replace(/[▲▼]/g, '').trim())).toEqual(['Nome', 'Perfil', 'Situação', 'Ações']);
    const row = screen.getByText('Ana Costa').closest('tr')!;
    expect(within(row).getByText('ana.costa@example.test')).toBeInTheDocument();
    expect(within(row).getByText('Ativo')).toBeInTheDocument();
    expect(within(screen.getByText('Bruno Lima').closest('tr')!).getByText('Inativo')).toBeInTheDocument();
    expect(screen.queryByText(/Página 1 de 1/)).not.toBeInTheDocument();
  });

  it('filtra por perfil e muda itens por página pela API', () => {
    const props = renderList({ totalPages: 2, usersTotalItems: 12 });
    fireEvent.change(screen.getByLabelText('Filtrar por perfil'), { target: { value: '2' } });
    expect(props.onProfileFilterChange).toHaveBeenCalledWith(2);
    fireEvent.change(screen.getByLabelText('Filtrar por perfil'), { target: { value: '' } });
    expect(props.onProfileFilterChange).toHaveBeenLastCalledWith('');
    expect(within(screen.getByLabelText('Filtrar por perfil')).queryByRole('option', { name: 'Paciente' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Por página'), { target: { value: '25' } });
    expect(props.onPageSizeChange).toHaveBeenCalledWith(25);
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
  });

  it('filtra por situação e mostra o panorama de ativos e inativos no cabeçalho', () => {
    const onStatusFilterChange = vi.fn();
    renderList({ onStatusFilterChange, usersSummary: { ativos: 10, inativos: 2 } });
    // Sem filtro o total não se repete (já está no título); com filtro ele aparece.
    expect(screen.queryByText('12 usuários no total')).not.toBeInTheDocument();
    expect(screen.getByText('10 ativos')).toBeInTheDocument();
    expect(screen.getByText('2 inativos')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar por situação'), { target: { value: 'inativos' } });
    expect(onStatusFilterChange).toHaveBeenCalledWith('inativos');
  });

  it('com filtro, o panorama mostra também o total da clínica', () => {
    renderList({ statusFilter: 'inativos', usersSummary: { ativos: 10, inativos: 2 } });
    expect(screen.getByText('12 usuários no total')).toBeInTheDocument();
  });

  it('sem panorama (resposta antiga da API) mostra só o título', () => {
    renderList({ usersSummary: null });
    expect(screen.queryByText(/no total/)).not.toBeInTheDocument();
  });

  it('menu "⋯" abre detalhes, contato e senha temporária só para usuário ativo', () => {
    const props = renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações de Ana Costa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Detalhes de Ana Costa' }));
    expect(props.onSelectInfoUser).toHaveBeenCalledWith(medico);
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações de Ana Costa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar senha temporária para Ana Costa' }));
    // A janela continua aberta depois que o menu fecha.
    expect(screen.getByText('Confirmar geração')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações de Bruno Lima' }));
    expect(screen.queryByRole('button', { name: 'Gerar senha temporária para Bruno Lima' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excluir Bruno Lima' })).toBeInTheDocument();
  });
});

describe('cadastro de usuário', () => {
  function renderForm(perfilId: number) {
    const formData: UserFormData = { ...emptyUserForm, perfilId };
    render(<UserForm identitySession={{ token: 't', user: { id: 99, perfilId: 1 } } as AuthSession} onIdentityChanged={vi.fn()}
      canAccessUsers canUseUserForm isSuperAdmin={false} editingId={null} editingUserDetails={null} formData={formData} formError=""
      formLoading={false} pendingUserFiles={[]} photoInputKey={0} userFileInputKey={0} sessionToken="token" setFormData={vi.fn()}
      onClose={vi.fn()} onSubmit={vi.fn()} onProfilePhotoChange={vi.fn()} onRemoveProfilePhoto={vi.fn()} onUserFilesChange={vi.fn()}
      onRemovePendingUserFile={vi.fn()} onDeleteUserArquivo={vi.fn()} />);
  }

  it('agrupa em seções, descreve o perfil e mostra registro profissional só para médicos', () => {
    renderForm(2);
    expect(screen.getAllByRole('group').map((group) => group.querySelector('legend')?.textContent).filter(Boolean))
      .toEqual(['Dados pessoais', 'Acesso', 'Registro profissional']);
    expect(screen.getByLabelText('Perfil')).toHaveAccessibleDescription(/pacientes vinculados/);
    expect(screen.getByLabelText('Usuário ativo')).toHaveAccessibleDescription('Usuários inativos não conseguem entrar nesta clínica.');
    expect(screen.getByLabelText('Documentos do médico')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cadastrar usuário/ })).toBeInTheDocument();
  });

  it('para Controller não mostra registro profissional', () => {
    renderForm(4);
    expect(screen.queryByText('Registro profissional')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('CRM')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Perfil')).toHaveAccessibleDescription(/não exclui pacientes/);
  });
});

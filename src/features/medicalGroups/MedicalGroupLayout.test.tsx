import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MedicalGroup, MedicalGroupFormData, MedicalUserOption } from '../../types';
import { MedicalGroupForm } from './MedicalGroupForm';
import { MedicalGroupList, membersSummary } from './MedicalGroupList';

const doctors: MedicalUserOption[] = [
  { id: 1, nome: 'ana costa', email: 'ana.costa@example.test' },
  { id: 2, nome: 'Carla Souza', email: 'carla.souza@example.test' },
  { id: 3, nome: 'João Santos', email: 'joao.santos@example.test' },
];
const group = (id: number, members: number[], ativo = true): MedicalGroup => ({
  id, nome: `Grupo ${id}`, ativo, dataCadastro: '2026-12-01T00:00:00Z', membrosCount: members.length,
  membros: members.map((userId) => ({ userId, nome: doctors[userId - 1].nome, email: doctors[userId - 1].email })),
});
const listProps = (overrides: Partial<Parameters<typeof MedicalGroupList>[0]> = {}) => ({
  groups: [], groupsLoading: false, groupsError: '', successMessage: '', totalItems: 0, visibleStart: 0, visibleEnd: 0,
  currentPage: 1, totalPages: 1, searchTerm: '', sortBy: 'nome', sortDirection: 'asc' as const, onSearchChange: vi.fn(),
  onPageChange: vi.fn(), onSortChange: vi.fn(), onOpenNewForm: vi.fn(), onEditGroup: vi.fn(), onDeleteGroup: vi.fn(), onRefresh: vi.fn(),
  ...overrides,
});

function FormHarness({ initial = [] as number[] }) {
  const [formData, setFormData] = useState<MedicalGroupFormData>({ nome: '', ativo: true, medicoUserIds: initial });
  return <MedicalGroupForm editingGroupId={null} formData={formData} formError="" formLoading={false}
    availableMedicalUsers={doctors} setFormData={setFormData} onClose={vi.fn()} onSubmit={vi.fn()} />;
}

describe('MedicalGroupList', () => {
  it('sem grupos e sem busca mostra a explicação e o cadastro, sem tabela nem paginação', () => {
    const onOpenNewForm = vi.fn();
    render(<MedicalGroupList {...listProps({ onOpenNewForm })} />);
    expect(screen.getByRole('heading', { name: 'Nenhum grupo cadastrado' })).toBeInTheDocument();
    expect(screen.getByText('Nenhum grupo médico cadastrado')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/Página 1 de 1/)).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Novo grupo médico/ })[1]);
    expect(onOpenNewForm).toHaveBeenCalledOnce();
  });

  it('com busca sem resultado mantém a tabela e cita o termo', () => {
    render(<MedicalGroupList {...listProps({ searchTerm: 'cardio' })} />);
    expect(screen.getByText('Nenhum grupo médico encontrado para "cardio".')).toBeInTheDocument();
  });

  it('resume os membros numa coluna e mostra a paginação só com mais de uma página', () => {
    expect(membersSummary(group(1, [1, 2, 3]))).toBe('3 · Ana Costa, Carla Souza e mais 1');
    expect(membersSummary(group(2, []))).toBe('Nenhum médico');
    render(<MedicalGroupList {...listProps({ groups: [group(1, [1, 2]), group(2, [3], false)], totalItems: 2, visibleStart: 1, visibleEnd: 2 })} />);
    expect(screen.getByRole('heading', { name: '2 grupos cadastrados' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent?.replace(/[▲▼]/g, '').trim())).toEqual(['Grupo', 'Membros', 'Situação', 'Ações']);
    expect(screen.getByText('2 · Ana Costa, Carla Souza')).toBeInTheDocument();
    expect(screen.queryByText(/Página 1 de/)).not.toBeInTheDocument();
  });
});

describe('MedicalGroupForm', () => {
  it('busca, seleciona os encontrados e remove pela etiqueta', () => {
    render(<FormHarness />);
    expect(screen.getByRole('status')).toHaveTextContent('Selecione ao menos um médico');
    fireEvent.change(screen.getByLabelText('Buscar médico'), { target: { value: 'joao' } });
    const list = screen.getByRole('group', { name: 'Médicos disponíveis' });
    expect(within(list).getAllByRole('checkbox')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar os encontrados' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 médico selecionado');
    fireEvent.change(screen.getByLabelText('Buscar médico'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar todos' }));
    expect(screen.getByRole('status')).toHaveTextContent('3 médicos selecionados');
    const chips = screen.getByRole('list', { name: 'Médicos selecionados' });
    fireEvent.click(within(chips).getByRole('button', { name: 'Remover Carla Souza do grupo' }));
    expect(screen.getByRole('status')).toHaveTextContent('2 médicos selecionados');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cadastrar grupo médico/ })).toBeInTheDocument();
  });

  it('desmarca todos quando todos já estão selecionados', () => {
    render(<FormHarness initial={[1, 2, 3]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar todos' }));
    expect(screen.getByRole('status')).toHaveTextContent('Selecione ao menos um médico');
  });
});

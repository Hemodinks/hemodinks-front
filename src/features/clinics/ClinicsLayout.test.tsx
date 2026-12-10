import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '../../queryClient';
import { mockSession } from '../../test/appTestData';
import { listPlatformClinics, updatePlatformClinic } from '../../services';
import type { PlatformClinic } from '../../types';
import { ADMIN_PROFILE_ID, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatters';
import { ClinicsPage } from './ClinicsPage';
import { matchesClinicSearch, subscriptionInfo } from './clinicDisplay';

vi.mock('../../services', async (original) => ({
  ...await original<typeof import('../../services')>(), listPlatformClinics: vi.fn(), updatePlatformClinic: vi.fn(),
  listClinicTeams: vi.fn().mockResolvedValue([]), listClinicTeamUsers: vi.fn().mockResolvedValue([]),
}));

const clinic = (id: number, nome: string, overrides: Partial<PlatformClinic> = {}): PlatformClinic => ({
  id, nome, slug: `c${id}`, cnpj: '11222333000181', ativa: true, plano: 'Parcial', modulosLiberados: ['usuarios', 'pacientes'],
  assinaturaStatus: 'Ativa', assinaturaValidaAte: '2027-01-06T00:00:00', limiteUsuarios: 10, usuarios: 3, dataCadastro: '2026-01-01', ...overrides,
});

function renderPage(perfilId: number, clinics: PlatformClinic[]) {
  vi.mocked(listPlatformClinics).mockResolvedValue(clinics);
  render(<QueryClientProvider client={queryClient}><MemoryRouter>
    <ClinicsPage session={mockSession({ perfilId, clinicaId: 1 })} onClinicSelected={vi.fn()} />
  </MemoryRouter></QueryClientProvider>);
}

describe('clínicas: layout', () => {
  beforeEach(() => vi.clearAllMocks());

  it('Administrador vê o resumo da própria clínica e o plano só leitura no formulário, sem enviá-lo', async () => {
    vi.mocked(updatePlatformClinic).mockResolvedValue(clinic(1, 'Clínica Alfa'));
    renderPage(ADMIN_PROFILE_ID, [clinic(1, 'Clínica Alfa')]);
    expect(await screen.findByRole('heading', { name: 'Dados da clínica' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('3 de 10')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Editar dados da clínica/ }));
    expect(screen.queryByLabelText('Plano')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Limite de usuários')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Clínica ativa')).not.toBeInTheDocument();
    expect(screen.getByText('Usuários, Pacientes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar clínica' }));
    await vi.waitFor(() => expect(updatePlatformClinic).toHaveBeenCalled());
    const payload = vi.mocked(updatePlatformClinic).mock.calls[0][1];
    for (const field of ['plano', 'modulosLiberados', 'assinaturaStatus', 'ativa', 'limiteUsuarios', 'trialAte', 'assinaturaValidaAte'])
      expect(payload).not.toHaveProperty(field);
  });

  it('SuperAdministrador vê a lista com busca, clínica atual, uso de usuários e edita o plano', async () => {
    renderPage(SUPER_ADMIN_PROFILE_ID, [clinic(1, 'Clínica Alfa'), clinic(2, 'Clínica Beta', { cnpj: '33000167000101' })]);
    expect(await screen.findByRole('heading', { name: '2 clínicas cadastradas' })).toBeInTheDocument();
    const alfa = screen.getByText('Clínica Alfa').closest('tr')!;
    expect(within(alfa).getByText('Atual')).toBeInTheDocument();
    expect(within(alfa).queryByRole('button', { name: 'Acessar Clínica Alfa' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Acessar Clínica Beta' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar clínicas'), { target: { value: '33.000.167' } });
    expect(screen.queryByText('Clínica Alfa')).not.toBeInTheDocument();
    expect(screen.getByText('Clínica Beta')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Editar Clínica Beta' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Plano')).toBeInTheDocument();
    expect(screen.getByLabelText('Clínica ativa')).toHaveAccessibleDescription(/nenhum usuário consegue entrar/);
    expect(screen.getByRole('group', { name: 'Equipes' })).toBeInTheDocument();
  });
});

describe('clínicas: assinatura e busca', () => {
  const today = new Date(2026, 11, 1);
  it('avisa vencida, vencendo em até 30 dias e trial encerrado', () => {
    expect(subscriptionInfo(clinic(1, 'A', { assinaturaValidaAte: '2026-11-30T00:00:00' }), today).alert).toEqual({ tone: 'expired', label: 'Vencida' });
    expect(subscriptionInfo(clinic(1, 'A', { assinaturaValidaAte: '2026-12-11T00:00:00' }), today).alert).toEqual({ tone: 'soon', label: 'Vence em 10 dias' });
    expect(subscriptionInfo(clinic(1, 'A', { assinaturaValidaAte: '2027-03-01T00:00:00' }), today).alert).toBeUndefined();
    expect(subscriptionInfo(clinic(1, 'A', { plano: 'Trial', trialAte: '2026-11-20T13:00:00Z' }), today))
      .toMatchObject({ detail: 'Trial até 20/11/2026', alert: { tone: 'expired', label: 'Trial encerrado' } });
    expect(subscriptionInfo(clinic(1, 'A', { ativa: false, assinaturaValidaAte: '2026-11-30T00:00:00' }), today).alert).toBeUndefined();
  });

  it('busca por nome sem acento, identificador e CNPJ', () => {
    const item = clinic(7, 'Clínica São Lucas', { slug: 'sao-lucas', cnpj: '11222333000181' });
    expect(matchesClinicSearch(item, 'sao luc')).toBe(true);
    expect(matchesClinicSearch(item, 'sao-lucas')).toBe(true);
    expect(matchesClinicSearch(item, '11.222.333')).toBe(true);
    expect(matchesClinicSearch(item, 'centro')).toBe(false);
  });
});

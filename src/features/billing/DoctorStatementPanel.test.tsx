import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getExtratoMedico, getFaturamentosMedicos, type ExtratoMedico } from '../../services';
import { advanceSessionEpoch } from '../../services/sessionEpoch';
import { downloadBlob } from '../../shared/utils/downloadFile';
import type { AuthSession, MedicalUserOption, Paciente } from '../../types';
import { DoctorStatementPanel } from './DoctorStatementPanel';
import { getStatementDoctors, getStatementFileName, getStatementPeriods } from './doctorStatement';
import { createDoctorStatementPdf } from './doctorStatementPdf';

vi.mock('../../services', () => ({ getExtratoMedico: vi.fn(), getFaturamentosMedicos: vi.fn(), getSystemSettingsCompanyPhoto: vi.fn().mockResolvedValue(new Blob()) }));
vi.mock('../../shared/utils/downloadFile', () => ({ downloadBlob: vi.fn() }));

const surgery = { pacienteId: 1, paciente: 'MARIA SOUZA', data: '2026-08-10T00:00:00', convenio: 'Unimed', procedimento: 'Angioplastia',
  faturado: 1000, pago: 900, glosado: 100, aReceber: 0, statusPago: true };
const statement = (extra: Partial<ExtratoMedico> = {}): ExtratoMedico => ({
  medicoUserId: 7, medico: 'José Ávila', ano: 2026, mes: 8,
  resumo: { cirurgias: 3, faturado: 3300, pago: 900, glosado: 600, aReceber: 1500, pagasSemValor: 1 },
  cirurgias: [
    surgery,
    { ...surgery, pacienteId: 2, paciente: 'ANA LIMA', faturado: 2000, pago: null, glosado: 500, aReceber: 1500, statusPago: false },
    { ...surgery, pacienteId: 3, paciente: 'RUI DIAS', faturado: 300, pago: null, glosado: 0 },
  ],
  participacoesAuxiliar: [{ pacienteId: 9, paciente: 'LIA REIS', data: '2026-08-12T00:00:00', convenio: 'Amil', procedimento: 'Bypass', cirurgiao: 'Dra. Colega' }],
  ...extra,
});
const patients = [
  { id: 1, medicoUserId: 7, medico: 'José Ávila', medicoAuxiliar1UserId: 8, medicoAuxiliar1: 'Dra. Colega', dataAtendimento: '2026-08-10T00:00:00' },
  { id: 2, medicoUserId: null, medico: 'Texto livre', dataAtendimento: '2025-03-01T00:00:00' },
] as unknown as Paciente[];
const users = [{ id: 7, nome: 'José Ávila', email: 'a@b.c' }] as MedicalUserOption[];
const session = (perfilId: number, id = 7) => ({ token: 't', user: { id, perfilId, nome: 'José Ávila' } }) as unknown as AuthSession;
const money = (value?: string | null) => (value ?? '').replace(/\s/g, ' ');

const renderPanel = (perfilId: number, medicalUsers = users) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <DoctorStatementPanel session={session(perfilId)} isMedical={perfilId === 2} medicalUsers={medicalUsers} companyName="Clínica" />
  </QueryClientProvider>);

describe('DoctorStatementPanel (#543)', () => {
  beforeEach(() => {
    vi.mocked(downloadBlob).mockReset();
    vi.mocked(getExtratoMedico).mockReset().mockResolvedValue(statement());
    vi.mocked(getFaturamentosMedicos).mockReset().mockResolvedValue({ items: patients, totalItems: 2, totalPages: 1, page: 1, pageSize: 100 } as never);
  });

  it('médico vê o próprio extrato do mês mais recente, sem escolher médico', async () => {
    renderPanel(2);

    const table = await screen.findByRole('region', { name: 'Cirurgias do extrato' });
    expect(getExtratoMedico).toHaveBeenCalledWith('t', { ano: 2026, mes: 8, medicoUserId: 7 });
    expect(screen.queryByLabelText('Médico')).not.toBeInTheDocument();
    const card = (label: string) => money(screen.getAllByText(label).find((item) => item.tagName === 'DT')?.closest('div')?.textContent);
    expect(card('Faturado')).toContain('R$ 3.300,00');
    expect(card('Pago')).toContain('R$ 900,00');
    expect(card('Glosado')).toContain('R$ 600,00');
    expect(card('A receber')).toContain('R$ 1.500,00');
    const rows = within(table).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Paga');
    expect(rows[2]).toHaveTextContent('A receber');
    expect(rows[3]).toHaveTextContent('Paga, sem valor registrado');
    for (const row of rows.slice(1)) for (const cell of within(row).getAllByRole('cell')) expect(cell).toHaveAttribute('data-label');
    expect(screen.getByText(/nem sempre é igual ao faturado/)).toHaveTextContent('1 cirurgia está marcada como paga sem valor registrado');

    const assist = screen.getByText(/Cirurgião:/).closest('li');
    expect(assist).toHaveTextContent('Lia Reis');
    expect(assist?.textContent).not.toContain('R$');
  });

  it('administrador escolhe o médico e o mês; nada é pedido antes da escolha', async () => {
    renderPanel(1);

    const doctor = await screen.findByLabelText('Médico');
    expect(within(doctor).getAllByRole('option').map((item) => item.textContent)).toHaveLength(3);
    expect(screen.getByText('Escolha um médico para ver o extrato.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Baixar PDF' })).toBeDisabled();
    expect(getExtratoMedico).not.toHaveBeenCalled();

    fireEvent.change(doctor, { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Mês'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Ano'), { target: { value: '2025' } });
    await waitFor(() => expect(getExtratoMedico).toHaveBeenLastCalledWith('t', { ano: 2025, mes: 3, medicoUserId: 8 }));
  });

  it('mostra erro da API e mês vazio', async () => {
    vi.mocked(getExtratoMedico).mockRejectedValueOnce(new Error('Registro nao encontrado.'));
    const { unmount } = renderPanel(2);
    expect(await screen.findByText('Registro nao encontrado.')).toBeInTheDocument();
    unmount();

    vi.mocked(getExtratoMedico).mockResolvedValue(statement({ cirurgias: [], participacoesAuxiliar: [], resumo: { cirurgias: 0, faturado: 0, pago: 0, glosado: 0, aReceber: 0, pagasSemValor: 0 } }));
    renderPanel(2);
    expect(await screen.findByText('Nenhuma cirurgia como cirurgião principal neste mês.')).toBeInTheDocument();
  });

  it('baixa o PDF e não baixa se a sessão mudar no meio', async () => {
    renderPanel(2);
    await screen.findByRole('region', { name: 'Cirurgias do extrato' });
    const button = () => screen.getByRole('button', { name: 'Baixar PDF' });

    fireEvent.click(button());
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'extrato-jose-avila-2026-08.pdf'));

    await waitFor(() => expect(button()).toBeEnabled());
    fireEvent.click(button());
    advanceSessionEpoch();
    await waitFor(() => expect(button()).toBeEnabled());
    expect(downloadBlob).toHaveBeenCalledTimes(1);
  });
});

describe('regras do extrato', () => {
  it('lista médicos das cirurgias e, para a Equipe, só os membros', () => {
    expect(getStatementDoctors(patients, users, false).map((item) => item.id).sort()).toEqual([7, 8]);
    expect(getStatementDoctors(patients, users, true).map((item) => item.id)).toEqual([7]);
  });

  it('começa no mês mais recente com cirurgia, sem passar do atual', () => {
    const today = new Date(2026, 11, 15);
    const future = [...patients, { dataAtendimento: '2027-02-01' }] as Paciente[];
    expect(getStatementPeriods(future, today)).toEqual({ years: [2027, 2026, 2025], initial: { year: 2026, month: 8 } });
    expect(getStatementPeriods([], today)).toEqual({ years: [2026], initial: { year: 2026, month: 12 } });
  });

  it('gera o PDF com muitas cirurgias em mais de uma página', async () => {
    const data = statement({ cirurgias: Array.from({ length: 60 }, (_, index) => ({ ...surgery, pacienteId: index })) });
    const pdf = await createDoctorStatementPdf(data, { clinicName: 'Clínica', title: 'Extrato do médico', generatedAt: new Date('2026-12-10T12:00:00'), primaryColor: '#14877D', contextLines: [], logo: null });
    expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
    const text = pdf.output();
    expect(text).toContain('Extrato do m');
    expect(text).toContain('como auxiliar');
    expect(getStatementFileName(data)).toBe('extrato-jose-avila-2026-08.pdf');
  });
});

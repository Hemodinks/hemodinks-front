import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCartaRecursoGlosa, getMotivosGlosa, getSystemSettingsCompanyPhoto, marcarEnvioRecursoGlosa, registrarCartaRecursoGlosa, updateJustificativaRecurso, type CartaRecursoGlosa } from '../../../services';
import { resolveReportIdentity } from '../../../shared/export/reportIdentity';
import { downloadBlob } from '../../../shared/utils/downloadFile';
import { mockSession } from '../../../test/appTestData';
import { AppealTextsPanel } from '../../settings/AppealTextsPanel';
import { AppealLetterDialog } from './AppealLetterDialog';
import { createAppealLetterPdf, getAppealLetterRows } from './appealLetterPdf';

vi.mock('../../../services', () => ({
  getCartaRecursoGlosa: vi.fn(), getMotivosGlosa: vi.fn(), getSystemSettingsCompanyPhoto: vi.fn(),
  marcarEnvioRecursoGlosa: vi.fn(), registrarCartaRecursoGlosa: vi.fn(), updateJustificativaRecurso: vi.fn(),
}));
vi.mock('../../../shared/utils/downloadFile', () => ({ downloadBlob: vi.fn() }));

const letter: CartaRecursoGlosa = {
  clinica: 'Clínica Teste', clinicaCnpj: '11.222.333/0001-81', paciente: 'Maria Teste', convenio: 'Unimed', medico: 'Dr. Teste', hospital: 'Hospital Central',
  dataAtendimento: '2026-11-03T00:00:00', guiaAutorizacao: 'G-123', guiaInternacaoOuSadt: null,
  procedimentos: [{ codigo: '30906011', descricao: 'Angioplastia' }], valorGlosa: 350.5, pagamentoRegistrado: true,
  motivoGlosa: 'Valor acima do contratado', justificativa: 'Texto padrão da clínica.', dataGlosa: '2026-11-20', prazoRecursoGlosa: '2026-12-20', dataEnvioRecursoGlosa: null,
};
const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);
const openDialog = (data: Partial<CartaRecursoGlosa> = {}) => {
  vi.mocked(getCartaRecursoGlosa).mockResolvedValue({ ...letter, ...data });
  const onSent = vi.fn();
  wrap(<AppealLetterDialog token="t" pacienteId={42} onClose={vi.fn()} onSent={onSent} />);
  return { user: userEvent.setup(), onSent };
};
const identity = { clinicName: 'Clínica Teste', title: 'Recurso de glosa', generatedAt: new Date('2026-12-15T12:00:00Z'), primaryColor: '#14877D', contextLines: [], logo: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getSystemSettingsCompanyPhoto).mockRejectedValue(new Error('sem logo'));
  vi.mocked(registrarCartaRecursoGlosa).mockResolvedValue(undefined);
});

describe('PDF da carta', () => {
  it('traz os dados com motivo e deixa de fora o que não foi informado', async () => {
    const withReason = (await createAppealLetterPdf(letter, 350.5, 'Minha justificativa', identity)).output();
    for (const text of ['Maria Teste', 'Unimed', 'G-123', '30906011 - Angioplastia', 'Valor acima do contratado', 'Minha justificativa', '350,50', '11.222.333/0001-81'])
      expect(withReason).toContain(text);
    const labels = getAppealLetterRows({ ...letter, motivoGlosa: null, guiaAutorizacao: null }).map(([label]) => label);
    expect(labels).not.toContain('Motivo da glosa');
    expect(labels).not.toContain('Guia de autorização');
    expect((await createAppealLetterPdf({ ...letter, motivoGlosa: null }, 10, 'x', identity)).output()).not.toContain('Motivo da glosa');
  });

  it('justificativa longa continua em outra página', async () => {
    const document = await createAppealLetterPdf(letter, 10, Array.from({ length: 80 }, (_, index) => `Linha ${index}`).join('\n'), identity);
    expect(document.getNumberOfPages()).toBeGreaterThan(1);
    expect(document.output()).toContain('Linha 79');
  });

  it('sem foto cadastrada usa a mesma marca padrão dos outros relatórios', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sem rede'));
    const result = await resolveReportIdentity({ clinicName: 'C', title: 'T', logoLoader: () => Promise.reject(new Error('404')) });
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(result.logo).toBeNull(); // falha de imagem nunca impede o documento
    fetchSpy.mockRestore();
  });
});

describe('diálogo da carta', () => {
  it('registra na trilha antes de baixar, e o nome do arquivo não identifica o paciente', async () => {
    const { user } = openDialog();
    const text = await screen.findByLabelText('Justificativa');
    expect(text).toHaveValue('Texto padrão da clínica.');
    await user.clear(text);
    await user.type(text, 'Ajustado');
    await user.click(screen.getByRole('button', { name: 'Gerar PDF' }));
    expect(await screen.findByText(/PDF gerado/)).toBeInTheDocument();
    expect(registrarCartaRecursoGlosa).toHaveBeenCalledExactlyOnceWith('t', 42);
    expect(vi.mocked(downloadBlob).mock.calls[0][1]).toMatch(/^recurso-de-glosa-\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('sem registro na trilha não baixa', async () => {
    const { user } = openDialog();
    vi.mocked(registrarCartaRecursoGlosa).mockRejectedValue(new Error('Sem permissão'));
    await user.click(await screen.findByRole('button', { name: 'Gerar PDF' }));
    expect(await screen.findByText('Sem permissão')).toBeInTheDocument();
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it('avisa sobre pagamento e dados em falta e exige valor', async () => {
    const { user } = openDialog({ pagamentoRegistrado: false, valorGlosa: null, motivoGlosa: null, guiaAutorizacao: null });
    expect(await screen.findByText(/ainda não tem pagamento registrado/)).toBeInTheDocument();
    expect(screen.getByText(/Falta na ficha: guia, motivo da glosa/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar PDF' })).toBeDisabled();
    await user.type(screen.getByLabelText('Valor glosado'), '10000');
    expect(screen.getByRole('button', { name: 'Gerar PDF' })).toBeEnabled();
  });

  it('marca o envio, avisa a ficha e, no conflito, recarrega a data atual', async () => {
    const { user, onSent } = openDialog();
    const date = await screen.findByLabelText('Enviado em');
    await user.clear(date);
    await user.type(date, '01/12/2026');
    vi.mocked(marcarEnvioRecursoGlosa).mockRejectedValueOnce(new Error('Alterado por outra pessoa'));
    await user.click(screen.getByRole('button', { name: 'Marcar como enviado' }));
    expect(await screen.findByText('Alterado por outra pessoa')).toBeInTheDocument();
    await waitFor(() => expect(getCartaRecursoGlosa).toHaveBeenCalledTimes(2));

    vi.mocked(marcarEnvioRecursoGlosa).mockResolvedValue({ dataEnvioRecursoGlosa: '2026-12-01' });
    await user.click(screen.getByRole('button', { name: 'Marcar como enviado' }));
    expect(await screen.findByText('Recurso marcado como enviado em 01/12/2026.')).toBeInTheDocument();
    expect(marcarEnvioRecursoGlosa).toHaveBeenLastCalledWith('t', 42, '2026-12-01', null);
    expect(onSent).toHaveBeenCalledWith('01/12/2026');
  });
});

describe('textos da carta em Opções', () => {
  it('salva o texto do motivo escolhido e volta ao padrão', async () => {
    const user = userEvent.setup();
    const other = { id: 2, descricao: 'Outro', justificativaRecurso: 'Padrão 2', justificativaPersonalizada: false };
    vi.mocked(getMotivosGlosa).mockResolvedValue([{ id: 1, descricao: 'Documentação incompleta', justificativaRecurso: 'Padrão 1', justificativaPersonalizada: false }, other]);
    vi.mocked(updateJustificativaRecurso).mockResolvedValueOnce({ ...other, justificativaRecurso: 'Novo', justificativaPersonalizada: true }).mockResolvedValueOnce(other);
    wrap(<AppealTextsPanel session={mockSession()} />);
    await user.selectOptions(await screen.findByLabelText('Motivo da glosa'), '2');
    const text = screen.getByLabelText('Justificativa');
    expect(text).toHaveValue('Padrão 2');
    expect(screen.getByRole('button', { name: 'Salvar texto' })).toBeDisabled();
    await user.clear(text);
    await user.type(text, 'Novo');
    await user.click(screen.getByRole('button', { name: 'Salvar texto' }));
    expect(updateJustificativaRecurso).toHaveBeenCalledWith('jwt-token', 2, 'Novo');
    expect(await screen.findByText('Texto de “Outro” salvo.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voltar ao texto padrão' }));
    expect(updateJustificativaRecurso).toHaveBeenLastCalledWith('jwt-token', 2, '');
    await waitFor(() => expect(text).toHaveValue('Padrão 2'));
  });
});

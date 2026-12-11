import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmConciliacao, previewConciliacao, type Conciliacao } from '../../services';
import { BillingReconciliationDialog } from './BillingReconciliationDialog';

vi.mock('../../services', () => ({ previewConciliacao: vi.fn(), confirmConciliacao: vi.fn() }));

const previa = (extra: Partial<Conciliacao> = {}): Conciliacao => ({
  formato: 'CSV', confirmada: false, aplicados: 0,
  resumo: { itens: 2, aBaixar: 1, jaConciliados: 0, semCorrespondencia: 1, pendentes: 0, valorPago: 800, valorGlosa: 200 },
  itens: [
    { linha: 2, guia: '123', nomeArquivo: 'Maria', dataAtendimento: '2026-11-05', valorInformado: 1000, valorPago: 800, valorGlosa: 200,
      motivoGlosa: 'Documentação incompleta', dataPagamento: '2026-11-20', pacienteId: 7, pacienteNome: 'Maria Souza', situacao: 'pago-com-glosa', mensagem: null },
    { linha: 3, guia: '999', nomeArquivo: null, dataAtendimento: null, valorInformado: null, valorPago: 50, valorGlosa: 0,
      motivoGlosa: null, dataPagamento: null, pacienteId: null, pacienteNome: null, situacao: 'sem-correspondencia', mensagem: 'Nenhum atendimento com esta guia.' },
  ],
  ...extra,
});

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const onClose = vi.fn();
  render(<QueryClientProvider client={client}><BillingReconciliationDialog token="t" onClose={onClose} /></QueryClientProvider>);
  return { invalidate, onClose };
};
const file = new File(['guia;valor_pago\n123;800'], 'demonstrativo.csv', { type: 'text/csv' });

describe('BillingReconciliationDialog (#518)', () => {
  beforeEach(() => { vi.mocked(previewConciliacao).mockReset(); vi.mocked(confirmConciliacao).mockReset(); });

  it('mostra a prévia sem gravar e só baixa após confirmar', async () => {
    vi.mocked(previewConciliacao).mockResolvedValue(previa());
    vi.mocked(confirmConciliacao).mockResolvedValue(previa({ confirmada: true, aplicados: 1 }));
    const { invalidate } = setup();

    await userEvent.upload(screen.getByLabelText('Arquivo do demonstrativo'), file);

    const resumo = await screen.findByLabelText('Resumo da conciliação');
    expect(within(resumo).getByText('A baixar').nextSibling).toHaveTextContent('1');
    expect(within(resumo).getByText('Para revisar').nextSibling).toHaveTextContent('1');
    expect(previewConciliacao).toHaveBeenCalledWith('t', file);
    expect(confirmConciliacao).not.toHaveBeenCalled();
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Maria Souza');
    expect(rows[1]).toHaveTextContent('05/11/2026');
    expect(rows[1]).toHaveTextContent('Pago com glosa');
    expect(rows[2]).toHaveTextContent('Sem correspondência');
    expect(rows[2]).toHaveTextContent('Nenhum atendimento com esta guia.');

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar baixa de 1 atendimento' }));

    expect(await screen.findByText('1 atendimento baixado com sucesso.')).toBeInTheDocument();
    expect(confirmConciliacao).toHaveBeenCalledWith('t', file);
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['billingRecords'] }));
    expect(screen.queryByRole('button', { name: /Confirmar baixa/ })).not.toBeInTheDocument();
  });

  it('desabilita a confirmação quando nada há para baixar e mostra o erro da API', async () => {
    vi.mocked(previewConciliacao).mockResolvedValueOnce(previa({ resumo: { ...previa().resumo, aBaixar: 0 } }));
    setup();
    await userEvent.upload(screen.getByLabelText('Arquivo do demonstrativo'), file);
    expect(await screen.findByRole('button', { name: 'Confirmar baixa de 0 atendimentos' })).toBeDisabled();

    vi.mocked(previewConciliacao).mockRejectedValueOnce(new Error('Layout do demonstrativo não reconhecido.'));
    await userEvent.upload(screen.getByLabelText('Arquivo do demonstrativo'), new File(['x'], 'outro.csv'));
    expect(await screen.findByText('Layout do demonstrativo não reconhecido.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Resumo da conciliação')).not.toBeInTheDocument();
  });

  it('fecha pelo botão Cancelar', async () => {
    const { onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
  });
});

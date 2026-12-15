import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPagoXCombinado, type ModeloCalculo, type PagoXCombinado, type PagoXCombinadoItem } from '../../services';
import { mockSession } from '../../test/appTestData';
import { AgreedValuePanel } from './AgreedValuePanel';
import { AgreedValueStrip } from './AgreedValueParts';
import { useAgreedValues } from './useAgreedValues';

vi.mock('../../services', () => ({ getPagoXCombinado: vi.fn() }));

const base: PagoXCombinadoItem = { pacienteId: 1, paciente: 'Maria', dataAtendimento: '2026-11-10T00:00:00', convenioId: 7, convenio: 'Unimed', situacao: 'abaixo',
  combinado: 12000, pago: 10000, glosa: 1500, diferenca: 2000, explicadaPorGlosa: 1500, semExplicacao: 500,
  procedimentos: [{ codigo: '31401015', procedimento: 'Embolização', preco: 10000, percentual: 100, valor: 10000 }, { codigo: '40813185', procedimento: 'Angiografia', preco: 4000, percentual: 50, valor: 2000 }] };
const report = (modelo: ModeloCalculo = 'percentual-por-convenio'): PagoXCombinado => ({
  modelo, modeloPadrao: 'percentual-por-convenio', percentualPadrao: 50,
  total: { comparadas: 1, abaixoDoCombinado: 1, semPreco: 1, semValorPago: 0, emAberto: 0, combinado: 12000, pago: 10000, explicadoPorGlosa: 1500, semExplicacao: 500, pagoAMais: 0 },
  convenios: [],
  itens: [base, { ...base, pacienteId: 2, paciente: 'Helena', dataAtendimento: '2026-10-05T00:00:00', convenioId: 8, convenio: 'Bradesco', situacao: 'sem-preco', combinado: null, diferenca: null, explicadaPorGlosa: 0, semExplicacao: 0,
    procedimentos: [{ codigo: '31401015', procedimento: 'Embolização', preco: null, percentual: null, valor: null }] }],
});
const session = (perfilId = 1) => mockSession({ perfilId });
const wrap = (node: React.ReactNode) => render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider></MemoryRouter>);
const plain = (node: Element) => (node.textContent ?? '').replace(/\s/g, ' ');

describe('aba Pago x combinado', () => {
  beforeEach(() => { vi.mocked(getPagoXCombinado).mockReset().mockImplementation(async (_token, query) => report(query?.modelo || undefined)); });

  it('soma o comparável, diz o que ficou de fora e abre a conta', async () => {
    const user = userEvent.setup();
    wrap(<AgreedValuePanel session={session()} />);
    expect(await screen.findByText(/Soma de 1 cirurgia comparada/)).toHaveTextContent('Fora da soma: 1 sem preço cadastrado.');
    expect(screen.getByRole('note')).toHaveTextContent('Bradesco: 31401015');
    expect(screen.getByRole('link', { name: /Cadastrar preços/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver conta de Maria' }));
    expect(plain(screen.getByRole('list', { name: 'Conta do valor combinado' }))).toContain('R$ 4.000,00 × 50% = R$ 2.000,00');
    expect(screen.getByRole('button', { name: 'Fechar conta de Maria' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('trocar o modelo no filtro consulta de novo e o selo indica o modelo', async () => {
    const user = userEvent.setup();
    wrap(<AgreedValuePanel session={session()} />);
    await screen.findByRole('button', { name: /Cálculo: percentual por convênio/ });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Modelo de cálculo' }), 'soma-integral');
    expect(await screen.findByRole('button', { name: /Cálculo: soma integral/ })).toBeInTheDocument();
    expect(getPagoXCombinado).toHaveBeenLastCalledWith('jwt-token', { modelo: 'soma-integral' });
  });

  it('filtra por período e avisa quando as datas estão invertidas', async () => {
    const user = userEvent.setup();
    wrap(<AgreedValuePanel session={session()} />);
    const table = await screen.findByRole('region', { name: 'Pago x combinado por cirurgia' });
    await user.type(screen.getByLabelText('Cirurgias a partir de'), '01/11/2026');
    await waitFor(() => expect(within(table).queryByText('Helena')).not.toBeInTheDocument());
    expect(within(table).getByText('Maria')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Cirurgias até'), '01/10/2026');
    expect(await screen.findByRole('alert')).toHaveTextContent('A data inicial não pode ser posterior');
  });

  it('médico vê a falta de preço sem o atalho de cadastro', async () => {
    wrap(<AgreedValuePanel session={session(2)} />);
    expect(await screen.findByRole('note')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Cadastrar preços/ })).not.toBeInTheDocument();
  });

  it('avisa quando o cálculo falha', async () => {
    vi.mocked(getPagoXCombinado).mockRejectedValue(new Error('falhou'));
    wrap(<AgreedValuePanel session={session()} />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

function Strip({ perfilId }: { perfilId: number }) {
  return <AgreedValueStrip values={useAgreedValues(session(perfilId))} patientIds={[1, 2]} />;
}

describe('faixa de Faturamento, Histórico e Relatórios', () => {
  beforeEach(() => { vi.mocked(getPagoXCombinado).mockReset().mockResolvedValue(report()); });

  it('mostra a soma das cirurgias da tela', async () => {
    wrap(<Strip perfilId={4} />);
    const strip = await screen.findByRole('region', { name: 'Pago x combinado das cirurgias filtradas' });
    expect(plain(strip)).toContain('R$ 500,00');
    expect(strip).toHaveTextContent('1 cirurgia comparada nesta consulta. 1 ficou fora da soma');
  });

  it('a Equipe não consulta nem vê', () => {
    const { container } = wrap(<Strip perfilId={6} />);
    expect(container).toBeEmptyDOMElement();
    expect(getPagoXCombinado).not.toHaveBeenCalled();
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAReceber, type AReceber } from '../../services';
import { BillingReceivables } from './BillingReceivables';

vi.mock('../../services', () => ({ getAReceber: vi.fn() }));

const faixas = (valor: number, quantidade = 1) => ({ quantidade, valor, ate30: valor, de31a60: 0, de61a90: 0, acima90: 0 });
const data = (extra: Partial<AReceber> = {}): AReceber => ({
  dataReferencia: '2026-12-11T00:00:00', minimoPagamentos: 3, prazoMedioClinicaDias: 37.5, amostraClinica: 4,
  total: { quantidade: 3, valor: 2650, ate30: 1550, de31a60: 400, de61a90: 500, acima90: 200 },
  convenios: [
    { convenioId: 1, convenio: 'Unimed', faixas: faixas(1850, 2), prazoMedioDias: 30, amostraPagamentos: 3, usaMediaClinica: false },
    { convenioId: null, convenio: 'Bradesco', faixas: faixas(700), prazoMedioDias: 37.5, amostraPagamentos: 1, usaMediaClinica: true },
    { convenioId: null, convenio: 'Sem convênio', faixas: faixas(100), prazoMedioDias: null, amostraPagamentos: 0, usaMediaClinica: true },
  ],
  previsao: { atrasado: 1100, proximos30: 1200, de31a60: 350, de61a90: 0, depois90: 0, semPrevisao: 0 },
  ...extra,
});

const renderPanel = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
  <BillingReceivables token="t" />
</QueryClientProvider>);
const money = (value: string) => value.replace(/\s/g, ' ');

describe('BillingReceivables (#516)', () => {
  beforeEach(() => { vi.mocked(getAReceber).mockReset(); });

  it('mostra faixas, previsão com a regra explicada e a tabela por convênio', async () => {
    vi.mocked(getAReceber).mockResolvedValue(data());
    renderPanel();

    expect(await screen.findByRole('heading', { name: 'A receber' })).toBeInTheDocument();
    expect(getAReceber).toHaveBeenCalledWith('t');
    expect(screen.getByText(/3 cirurgias consolidadas não pagas/)).toBeInTheDocument();
    expect(screen.getByText(/baseada no prazo médio de pagamento de cada convênio/i)).toHaveTextContent(
      'Convênios com menos de 3 pagamentos usam a média da clínica. Média da clínica: 37,5 dias (4 pagamentos).');
    const aging = screen.getByText('Acima de 90 dias').closest('div')!;
    expect(money(aging.textContent ?? '')).toContain('R$ 200,00');
    expect(money(screen.getByText('Previsão já passou').closest('div')!.textContent ?? '')).toContain('R$ 1.100,00');
    expect(screen.queryByText('Sem previsão')).not.toBeInTheDocument();

    const table = screen.getByRole('region', { name: 'A receber por convênio' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveTextContent('Unimed2 cirurgias');
    expect(rows[1]).toHaveTextContent('30 dias');
    expect(rows[2]).toHaveTextContent('37,5 dias (média da clínica)');
    expect(rows[3]).toHaveTextContent('Sem histórico');
  });

  it('colore faixas e prazo por período (30, 60, 90 dias) com selo em texto', async () => {
    vi.mocked(getAReceber).mockResolvedValue(data({ convenios: [
      { convenioId: 1, convenio: 'Unimed', faixas: faixas(100), prazoMedioDias: 30, amostraPagamentos: 3, usaMediaClinica: false },
      { convenioId: 2, convenio: 'Amil', faixas: faixas(100), prazoMedioDias: 86.7, amostraPagamentos: 3, usaMediaClinica: false },
      { convenioId: 3, convenio: 'Sul América', faixas: faixas(100), prazoMedioDias: 91.5, amostraPagamentos: 3, usaMediaClinica: false },
    ] }));
    renderPanel();

    const tone = async (label: string) => (await screen.findAllByText(label))[0].closest('.tone-card')?.getAttribute('data-tone');
    expect(await tone('Até 30 dias')).toBe('good');
    expect(await tone('Acima de 90 dias')).toBe('bad');
    expect(await tone('Previsão já passou')).toBe('bad');
    expect(await tone('Próximos 30 dias')).toBe('good');
    expect(screen.getAllByText('61 a 90 dias').map(item => item.closest('.tone-card')?.getAttribute('data-tone')).filter(Boolean)).toEqual(['warning', 'neutral']);

    const rows = within(screen.getByRole('region', { name: 'A receber por convênio' })).getAllByRole('row');
    expect(within(rows[1]).getByText('Até 30').closest('.tone-badge')).toHaveAttribute('data-tone', 'good');
    expect(within(rows[2]).getByText('61–90').closest('.tone-badge')).toHaveAttribute('data-tone', 'warning');
    expect(within(rows[3]).getByText('Acima de 90').closest('.tone-badge')).toHaveAttribute('data-tone', 'bad');
    expect(screen.getByRole('list', { name: 'Legenda das cores por período' })).toHaveTextContent('Acima de 90 dias ou previsão vencida');
  });

  it('cada valor leva o nome da coluna para o cartão do celular (#444)', async () => {
    vi.mocked(getAReceber).mockResolvedValue(data());
    renderPanel();

    const rows = within(await screen.findByRole('region', { name: 'A receber por convênio' })).getAllByRole('row');
    const labels = Array.from(rows[1].querySelectorAll('td')).map(cell => cell.getAttribute('data-label'));
    expect(labels).toEqual(['Em aberto', 'Até 30 dias', '31–60 dias', '61–90 dias', 'Acima de 90 dias', 'Prazo médio']);
  });

  it('mostra o valor sem previsão e a clínica sem histórico', async () => {
    vi.mocked(getAReceber).mockResolvedValue(data({
      prazoMedioClinicaDias: null, amostraClinica: 0,
      previsao: { atrasado: 0, proximos30: 0, de31a60: 0, de61a90: 0, depois90: 50, semPrevisao: 300 },
    }));
    renderPanel();

    expect(await screen.findByText('Sem previsão')).toBeInTheDocument();
    expect(screen.getByText('Depois de 90 dias')).toBeInTheDocument();
    expect(screen.getByText(/ainda não tem pagamentos registrados/)).toBeInTheDocument();
  });

  it('informa quando não há nada a receber', async () => {
    vi.mocked(getAReceber).mockResolvedValue(data({ total: faixas(0, 0), convenios: [] }));
    renderPanel();

    expect(await screen.findByText('Nenhum valor a receber no momento.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'A receber por convênio' })).not.toBeInTheDocument();
  });

  it('mostra erro quando a API falha ou devolve formato inesperado', async () => {
    vi.mocked(getAReceber).mockRejectedValueOnce(new Error('Sem permissão'));
    const { unmount } = renderPanel();
    expect(await screen.findByText('Sem permissão')).toBeInTheDocument();
    unmount();

    vi.mocked(getAReceber).mockResolvedValueOnce({} as AReceber);
    renderPanel();
    expect(await screen.findByText('Não foi possível calcular os valores a receber.')).toBeInTheDocument();
  });
});

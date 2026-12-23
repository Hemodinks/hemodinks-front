import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getIndicadoresClinica, type IndicadoresClinica } from '../../services';
import { DashboardIndicators } from './DashboardIndicators';

vi.mock('../../services', () => ({ getIndicadoresClinica: vi.fn() }));

const data = (extra: Partial<IndicadoresClinica> = {}): IndicadoresClinica => ({
  meses: 6, inicio: '2026-07-01T00:00:00', fim: '2027-01-01T00:00:00', cirurgiasConsolidadas: 3,
  diasMediosSolicitacaoConsolidacao: 15, amostraSolicitacaoConsolidacao: 2,
  diasMediosConsolidacaoRecebimento: 30, amostraConsolidacaoRecebimento: 1,
  valorFaturado: 2000, valorGlosado: 150, taxaGlosa: 0.075, ...extra,
});

describe('DashboardIndicators (#462)', () => {
  beforeEach(() => { vi.mocked(getIndicadoresClinica).mockReset(); });

  it('mostra os quatro indicadores do período e troca o período', async () => {
    vi.mocked(getIndicadoresClinica).mockResolvedValue(data());
    const onOpenBilling = vi.fn();
    render(<DashboardIndicators token="t" onOpenBilling={onOpenBilling} />);

    expect(await screen.findByText('15 dias')).toBeInTheDocument();
    expect(screen.getByText('30 dias')).toBeInTheDocument();
    expect(screen.getByText('7,5%')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(getIndicadoresClinica).toHaveBeenCalledWith('t', 6);
    expect(screen.getByRole('button', { name: '6 meses' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: '12 meses' }));
    expect(getIndicadoresClinica).toHaveBeenLastCalledWith('t', 12);
    await userEvent.click(screen.getByRole('button', { name: 'Ver faturamento' }));
    expect(onOpenBilling).toHaveBeenCalled();
  });

  it('colore os cartões pelo resultado, sempre com rótulo em texto', async () => {
    vi.mocked(getIndicadoresClinica).mockResolvedValue(data({ diasMediosSolicitacaoConsolidacao: 45, diasMediosConsolidacaoRecebimento: 62.6, taxaGlosa: 0.023 }));
    render(<DashboardIndicators token="t" />);

    const card = async (label: string) => (await screen.findByText(label)).closest('.tone-card')!;
    expect(await card('Da solicitação à consolidação')).toHaveAttribute('data-tone', 'average');
    expect(await card('Da consolidação ao recebimento')).toHaveAttribute('data-tone', 'bad');
    expect(await card('Taxa de glosa')).toHaveAttribute('data-tone', 'good');
    expect(await card('Cirurgias consolidadas')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByText('Na média')).toBeInTheDocument();
    expect(screen.getByText('Crítico')).toBeInTheDocument();
    expect(screen.getByText('Ótimo')).toBeInTheDocument();
  });

  it('sem amostra mostra traço em vez de zero', async () => {
    vi.mocked(getIndicadoresClinica).mockResolvedValue(data({ cirurgiasConsolidadas: 0, diasMediosSolicitacaoConsolidacao: null,
      amostraSolicitacaoConsolidacao: 0, diasMediosConsolidacaoRecebimento: null, amostraConsolidacaoRecebimento: 0,
      valorFaturado: 0, valorGlosado: 0, taxaGlosa: null }));
    render(<DashboardIndicators token="t" />);

    expect(await screen.findAllByText('—')).toHaveLength(3);
    expect(screen.getByText('Sem valores faturados')).toBeInTheDocument();
  });

  it('falha ou resposta inválida não derruba o painel', async () => {
    vi.mocked(getIndicadoresClinica).mockRejectedValue(new Error('403'));
    const { unmount } = render(<DashboardIndicators token="t" />);
    expect(await screen.findByText('Não foi possível calcular os indicadores agora.')).toBeInTheDocument();
    unmount();

    vi.mocked(getIndicadoresClinica).mockResolvedValue('<html>' as unknown as IndicadoresClinica);
    render(<DashboardIndicators token="t" />);
    expect(await screen.findByText('Não foi possível calcular os indicadores agora.')).toBeInTheDocument();
  });
});

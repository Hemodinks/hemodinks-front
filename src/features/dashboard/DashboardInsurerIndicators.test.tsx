import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { IndicadorConvenio } from '../../services';
import { DashboardInsurerIndicators } from './DashboardInsurerIndicators';

const item = (convenio: string, valorFaturado: number, taxaGlosa: number | null, dias: number | null = null): IndicadorConvenio => ({
  convenioId: null, convenio, cirurgias: 1, valorFaturado, valorGlosado: taxaGlosa ? valorFaturado * taxaGlosa : 0,
  taxaGlosa, diasMediosConsolidacaoRecebimento: dias, amostraConsolidacaoRecebimento: dias == null ? 0 : 2,
});
const names = () => within(screen.getByRole('region', { name: 'Por convênio' })).getAllByRole('rowheader')
  .map(cell => cell.textContent?.replace('Maior glosa', ''));

describe('DashboardInsurerIndicators (#517)', () => {
  const convenios = [
    item('Amil', 1000, 0.02, 40), item('Bradesco', 3000, 0.1, 20), item('Cassi', 500, 0.3),
    item('Unimed', 2000, 0.05, 30), item('Sem convênio', 100, null),
  ];

  it('ordena por faturado e destaca os 3 de maior taxa de glosa', () => {
    render(<DashboardInsurerIndicators convenios={convenios} />);

    expect(names()).toEqual(['Bradesco', 'Unimed', 'Amil', 'Cassi', 'Sem convênio']);
    const badges = screen.getAllByText('Maior glosa').map(badge => badge.closest('th')?.textContent?.replace('Maior glosa', ''));
    expect(badges.sort()).toEqual(['Bradesco', 'Cassi', 'Unimed']);
    expect(screen.getByRole('row', { name: /Cassi/ })).toHaveTextContent('30%');
    expect(screen.getByRole('row', { name: /Amil/ })).toHaveTextContent('40 dias');
    expect(screen.getByRole('columnheader', { name: 'Faturado' })).toHaveAttribute('aria-sort', 'descending');
  });

  it('troca a ordenação pela coluna e mantém vazios no fim', async () => {
    const user = userEvent.setup();
    render(<DashboardInsurerIndicators convenios={convenios} />);

    await user.click(screen.getByRole('button', { name: 'Taxa de glosa' }));
    expect(names()).toEqual(['Cassi', 'Bradesco', 'Unimed', 'Amil', 'Sem convênio']);
    await user.click(screen.getByRole('button', { name: /Taxa de glosa/ }));
    expect(names()).toEqual(['Amil', 'Unimed', 'Bradesco', 'Cassi', 'Sem convênio']);

    await user.click(screen.getByRole('button', { name: 'Convênio' }));
    expect(names()).toEqual(['Amil', 'Bradesco', 'Cassi', 'Sem convênio', 'Unimed']);
    await user.click(screen.getByRole('button', { name: 'Até receber' }));
    expect(names()).toEqual(['Amil', 'Unimed', 'Bradesco', 'Cassi', 'Sem convênio']);
  });

  it('cada valor leva o nome da coluna para o cartão do celular (#442)', () => {
    render(<DashboardInsurerIndicators convenios={convenios} />);

    const headers = within(screen.getByRole('region', { name: 'Por convênio' })).getAllByRole('columnheader')
      .slice(1).map(header => header.textContent?.replace(/[▲▼]/g, '').trim());
    const labels = within(screen.getByRole('row', { name: /Amil/ })).getAllByRole('cell').map(cell => cell.getAttribute('data-label'));
    expect(labels).toEqual(headers);
    expect(labels).toEqual(['Cirurgias', 'Faturado', 'Glosado', 'Taxa de glosa', 'Até receber']);
  });

  it('não renderiza sem convênios', () => {
    const { container } = render(<DashboardInsurerIndicators convenios={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

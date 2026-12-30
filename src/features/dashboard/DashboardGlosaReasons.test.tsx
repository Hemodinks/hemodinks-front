import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DashboardGlosaReasons } from './DashboardGlosaReasons';

describe('DashboardGlosaReasons (#517)', () => {
  it('lista os motivos com valor e participação no total glosado', () => {
    render(<DashboardGlosaReasons motivos={[
      { motivo: 'Documentação incompleta', cirurgias: 1, valorGlosado: 200, participacao: 0.8333 },
      { motivo: 'Não informado', cirurgias: 1, valorGlosado: 40, participacao: 0.1667 },
    ]} />);

    const rows = within(screen.getByRole('region', { name: 'Glosa por motivo' })).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent('Documentação incompleta');
    expect(rows[1]).toHaveTextContent('83,3%');
    expect(rows[2]).toHaveTextContent('Não informado');
  });

  it('não renderiza sem glosa no período', () => {
    const { container } = render(<DashboardGlosaReasons motivos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

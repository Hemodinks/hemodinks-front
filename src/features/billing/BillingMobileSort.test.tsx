import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BillingMobileSort } from './BillingMobileSort';

describe('ordenação do faturamento no celular', () => {
  it('usa o mesmo callback da tabela para escolher o campo e inverter a ordem', () => {
    const onSortChange = vi.fn();
    const { rerender } = render(<BillingMobileSort sortBy="patient" sortDirection="asc" onSortChange={onSortChange} />);
    expect(screen.getByLabelText('Ordenar por')).toHaveValue('patient');

    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'paymentDate' } });
    expect(onSortChange).toHaveBeenLastCalledWith('paymentDate');

    rerender(<BillingMobileSort sortBy="paymentDate" sortDirection="desc" onSortChange={onSortChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ordem decrescente. Inverter ordem' }));
    expect(onSortChange).toHaveBeenLastCalledWith('paymentDate');
  });
});

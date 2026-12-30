import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PatientMobileSort } from './PatientMobileSort';

describe('ordenação de pacientes no celular', () => {
  it('usa o mesmo callback da tabela para escolher o campo e inverter a ordem', () => {
    const onSortChange = vi.fn();
    const { rerender } = render(<PatientMobileSort sortBy="" sortDirection="desc" onSortChange={onSortChange} />);
    expect(screen.getByLabelText('Ordenar por')).toHaveValue('');
    expect(screen.getByRole('button', { name: /Inverter ordem/ })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'medico' } });
    expect(onSortChange).toHaveBeenLastCalledWith('medico');
    expect(screen.getByRole('option', { name: 'Ordem de cadastro' })).toHaveValue('cadastro');

    rerender(<PatientMobileSort sortBy="medico" sortDirection="asc" onSortChange={onSortChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ordem crescente. Inverter ordem' }));
    expect(onSortChange).toHaveBeenLastCalledWith('medico');
    expect(screen.queryByRole('option', { name: 'Mais recentes' })).not.toBeInTheDocument();
  });
});

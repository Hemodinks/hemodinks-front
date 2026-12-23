import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Paciente } from '../../types';
import { pluralize } from '../../shared/utils/pluralize';
import { BillingMonthField } from './BillingPageComponents';
import { getBillingActiveFilters } from './billingActiveFilters';
import { buildBillingRecords, createEmptyBillingFilters, summarizeBillingRecords } from './billingUtils';
import { getReportActiveFilters } from '../reports/reportActiveFilters';
import { emptyReportFilters } from '../reports/reportFilters';

const paciente: Paciente = {
  id: 1, userId: 11, data: '2026-06-18T00:00:00Z', nomePaciente: 'Maria de Souza', diagnostico: '', tratamentoMedico: '',
  hospitalId: 2, hospital: 'Hospital Central', ativo: true, arquivosCount: 0, arquivos: [], pagamento: 'R$ 1.000,00', repasseGlosa: 'R$ 200,00', statusPago: false, email: '', telefone: '',
};

describe('líquido do faturamento', () => {
  it('é sempre faturado menos glosa, mesmo com repasse médico gravado (o repasse antigo fazia o líquido passar do faturado)', () => {
    const records = buildBillingRecords([
      { ...paciente, faturamento: { id: 1, pacienteId: 1, anestesistaFaturadoSeparado: false, conferenciaPagamentoRealizada: false, dataCadastro: '2026-07-05T10:00:00Z', honorariosCirurgiao: 1000, valorGlosa: 200, repasseMedico: 5000 } },
      { ...paciente, id: 2, pagamento: '', repasseGlosa: '', faturamento: { id: 2, pacienteId: 2, anestesistaFaturadoSeparado: false, conferenciaPagamentoRealizada: false, dataCadastro: '2026-07-05T10:00:00Z', repasseMedico: 900 } },
    ]);
    expect(records.map((record) => record.netAmount)).toEqual([800, 0]);
    const summary = summarizeBillingRecords(records);
    expect(summary.totalNetAmount).toBeLessThanOrEqual(summary.totalGrossAmount);
  });
});

describe('etiquetas de filtros', () => {
  it('faturamento: gera etiquetas só dos filtros aplicados e não oferece remover o cirurgião fixo do médico', () => {
    const filters = { ...createEmptyBillingFilters('Dra. Ana'), convenio: 'Unimed', status: 'paid' as const, competenciaInicio: '2026-03', onlyPendingItems: true };
    const labels = getBillingActiveFilters(filters, { lockedDoctor: true }).map((chip) => chip.label);
    expect(labels).toEqual(['Convênio: Unimed', 'Status: Pagos', 'Competência a partir de 03/2026', 'Só checklist incompleto']);
    expect(getBillingActiveFilters(filters, { lockedDoctor: false }).map((chip) => chip.label)).toContain('Cirurgião: Dra. Ana');
    const remove = getBillingActiveFilters(filters, { lockedDoctor: true }).find((chip) => chip.key === 'status')!.remove;
    expect(remove(filters).status).toBe('all');
    expect(getBillingActiveFilters(createEmptyBillingFilters(''), { lockedDoctor: false })).toEqual([]);
  });

  it('relatórios: uma etiqueta por valor das listas, com o nome da opção', () => {
    const options = { doctors: [{ value: 'id:1', label: 'Dra. Ana' }], teams: [], medicalGroups: [], hospitals: [], convenios: [{ value: 'c1', label: 'Amil' }], procedures: [], opmeSuppliers: [] };
    const filters = { ...emptyReportFilters, doctors: ['id:1'], convenios: ['c1'], startDate: '2026-01-01' };
    const chips = getReportActiveFilters(filters, options);
    expect(chips.map((chip) => chip.label)).toEqual(['Consolidadas a partir de 01/01/2026', 'Médico: Dra. Ana', 'Convênio: Amil']);
    expect(chips[1].remove(filters).doctors).toEqual([]);
  });
});

describe('competência com mês e ano', () => {
  it('monta AAAA-MM pelos dois selects, completa o mês padrão e limpa ao desmarcar', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<BillingMonthField id="fim" label="Competência final" value="" onChange={onChange} defaultMonth="12" />);
    expect(screen.getByRole('group', { name: 'Competência final' })).toBeInTheDocument();
    // eslint-disable-next-line no-restricted-syntax -- ano local dos dois lados (opções do select e expectativa)
    const year = String(new Date().getFullYear());
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Competência final: ano' }), year);
    expect(onChange).toHaveBeenLastCalledWith(`${year}-12`);
    rerender(<BillingMonthField id="fim" label="Competência final" value="2025-04" onChange={onChange} />);
    expect(screen.getByRole('combobox', { name: 'Competência final: mês' })).toHaveValue('04');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Competência final: mês' }), '');
    expect(onChange).toHaveBeenLastCalledWith('');
  });
});

describe('plural', () => {
  it('evita o "(s)"', () => {
    expect(pluralize(1, 'cirurgia encontrada', 'cirurgias encontradas')).toBe('1 cirurgia encontrada');
    expect(pluralize(210, 'cirurgia encontrada', 'cirurgias encontradas')).toBe('210 cirurgias encontradas');
    expect(pluralize(0, 'item', 'itens')).toBe('0 itens');
  });
});

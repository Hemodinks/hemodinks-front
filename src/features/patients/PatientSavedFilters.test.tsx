import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PacienteFilters } from '../../appTypes';
import * as consent from '../../shared/privacy/consentStorage';
import { PatientSavedFilters } from './PatientSavedFilters';
import { readSavedPatientFilters, SAVED_PATIENT_FILTERS_KEY, savePatientFilter } from './savedPatientFilters';

const base: PacienteFilters = { medicoUserIds: [], convenioIds: [], procedimento: '', dataInicio: '', dataFinal: '', dataSolicitacaoInicio: '', dataSolicitacaoFinal: '' };

describe('filtros salvos de pacientes', () => {
  afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

  it('salva, aplica e exclui por clínica e usuário quando há consentimento', async () => {
    vi.spyOn(consent, 'hasPreferenceConsent').mockReturnValue(true);
    const onApply = vi.fn();
    const filters = { ...base, statusCirurgia: 'Consolidada', medicoUserIds: [7], pendenciaDataConsolidacao: true } as PacienteFilters;
    const { unmount } = render(<PatientSavedFilters scope="1:10" filters={filters} onApply={onApply} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Salvar filtros atuais como' }), 'Consolidadas do Dr. 7');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(readSavedPatientFilters('1:10')).toEqual([{ name: 'Consolidadas do Dr. 7', filters: { ...base, statusCirurgia: 'Consolidada', medicoUserIds: [7] } }]);
    expect(readSavedPatientFilters('2:10')).toEqual([]);
    expect(localStorage.getItem(SAVED_PATIENT_FILTERS_KEY)).toContain('1:10');
    unmount();

    render(<PatientSavedFilters scope="1:10" filters={base} onApply={onApply} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtros salvos' }), 'Consolidadas do Dr. 7');
    expect(onApply).toHaveBeenCalledWith({ ...base, statusCirurgia: 'Consolidada', medicoUserIds: [7] });
    await userEvent.click(screen.getByRole('button', { name: 'Excluir o filtro salvo Consolidadas do Dr. 7' }));
    expect(readSavedPatientFilters('1:10')).toEqual([]);
  });

  it('sem consentimento não grava no navegador', () => {
    vi.spyOn(consent, 'hasPreferenceConsent').mockReturnValue(false);
    savePatientFilter('3:1', 'Teste', base);
    expect(localStorage.getItem(SAVED_PATIENT_FILTERS_KEY)).toBeNull();
    expect(readSavedPatientFilters('3:1').map(item => item.name)).toEqual(['Teste']);
  });

  it('ignora conteúdo inválido no armazenamento', () => {
    vi.spyOn(consent, 'hasPreferenceConsent').mockReturnValue(true);
    localStorage.setItem(SAVED_PATIENT_FILTERS_KEY, '{quebrado');
    expect(readSavedPatientFilters('1:1')).toEqual([]);
    localStorage.setItem(SAVED_PATIENT_FILTERS_KEY, JSON.stringify({ '1:1': [{ nome: 'x' }, { name: 'ok', filters: base }] }));
    expect(readSavedPatientFilters('1:1').map(item => item.name)).toEqual(['ok']);
  });
});

import { describe, expect, it } from 'vitest';
import type { PlatformUsageSummary } from '../../services';
import { buildUsageClinicRows, buildUsageExportRows } from './systemUsageExport';

const data: PlatformUsageSummary = {
  inicio: '2026-12-15', fim: '2026-12-17', inicioAnterior: '2026-12-12', fimAnterior: '2026-12-14', clinicaId: null, hoje: '2026-12-17',
  retencaoMeses: 13, primeiroRegistro: '2026-10-01', total: 10, totalAnterior: 4, porDia: [],
  clinicas: [{ id: 1, nome: 'Padrão' }, { id: 2, nome: 'Beta' }],
  itens: [],
};
const items: PlatformUsageSummary['itens'] = [
  { chave: 'tela:pacientes', tipo: 'tela', nome: 'Pacientes', total: 8, totalAnterior: 4, ultimoUso: '2026-12-17', diasSemUso: 0, porDia: [],
    porClinica: [{ clinicaId: 1, total: 5 }, { clinicaId: 2, total: 3 }] },
  { chave: 'tela:agenda', tipo: 'tela', nome: 'Agenda', total: 0, totalAnterior: 0, ultimoUso: null, diasSemUso: null, porDia: [], porClinica: [] },
];

describe('planilha de uso do sistema', () => {
  it('monta uma linha por item com comparação, último uso como data e número de clínicas', () => {
    expect(buildUsageExportRows(items, data)).toEqual([
      { 'Tela ou funcionalidade': 'Pacientes', Tipo: 'Tela', 'Acessos no período': 8, Participação: '80%', 'Período anterior': 4, Variação: '+100%',
        'Data do último uso': '17/12/2026', 'Dias sem uso': 0, 'Clínicas que usaram': 2 },
      { 'Tela ou funcionalidade': 'Agenda', Tipo: 'Tela', 'Acessos no período': 0, Participação: '0%', 'Período anterior': 0, Variação: '—',
        'Data do último uso': 'Sem registro', 'Dias sem uso': 'Sem registro', 'Clínicas que usaram': 0 },
    ]);
  });

  it('indica falta de dados do período anterior', () => {
    const [row] = buildUsageExportRows(items, { ...data, inicioAnterior: null, fimAnterior: null });
    expect(row['Período anterior']).toBe('Sem dados');
    expect(row.Variação).toBe('Sem dados');
  });

  it('abre a quebra por clínica, da que mais usou', () => {
    expect(buildUsageClinicRows(items, data)).toEqual([
      { Clínica: 'Padrão', 'Tela ou funcionalidade': 'Pacientes', Tipo: 'Tela', 'Acessos no período': 5 },
      { Clínica: 'Beta', 'Tela ou funcionalidade': 'Pacientes', Tipo: 'Tela', 'Acessos no período': 3 },
    ]);
  });
});
